import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from } from 'rxjs';

import { Mensaje, EnviarMensajeRequest } from '../models/mensaje.model';
import { MensajeCryptoService } from './mensaje-crypto.service';
import { AuthService } from './auth.service';
import { ArchivoCryptoService } from './archivo-crypto.service';

@Injectable({
  providedIn: 'root'
})
export class MensajeService {

  private readonly API_URL = 'http://localhost:8181/api/mensajes';

  constructor(
    private http: HttpClient,
    private mensajeCrypto: MensajeCryptoService,
    private authService: AuthService,
    private archivoCrypto: ArchivoCryptoService
  ) {}

  
  // Enviar mensaje
  
  enviarMensaje(
    idChat: number | null,
    texto: string,
    idDestinatario: number,
    tipoChat: 'privado' | 'grupo' = 'privado'
  ): Observable<Mensaje> {
    return from(this.enviarMensajeCifrado(idChat, texto, idDestinatario, tipoChat));
  }

  private async enviarMensajeCifrado(
    idChat: number | null,
    texto: string,
    idDestinatario: number,
    tipoChat: 'privado' | 'grupo'
  ): Promise<Mensaje> {
    
    let contenidoFinal = texto;
    let debeEnviarDestinatario = false;

    if (tipoChat === 'privado') {
      if (!idDestinatario) {
        throw new Error('Se requiere idDestinatario para chats privados');
      }
      
      console.log(`🔒 Cifrando mensaje para usuario ${idDestinatario}...`);
      contenidoFinal = await this.mensajeCrypto.cifrarMensaje(texto, idDestinatario);
      debeEnviarDestinatario = true;
    } else {
      console.log(`📝 Enviando mensaje sin cifrar (grupo)`);
    }

    const request: EnviarMensajeRequest = {
      idChat: idChat, // Puede ser null si es primer mensaje
      contenido: contenidoFinal,
      tipoContenido: 'texto',
      idDestinatario: debeEnviarDestinatario ? idDestinatario : null
    };

    const mensaje = await this.http.post<Mensaje>(
      this.API_URL,
      request
    ).toPromise();

    console.log('✅ Mensaje enviado al servidor');

    return mensaje!;
  }

  
  // Listar mensajes
  
  listarMensajes(
    idChat: number,
    tipoChat: 'privado' | 'grupo' = 'privado'
  ): Observable<Mensaje[]> {
    return from(this.listarMensajesDescifrados(idChat, tipoChat));
  }

  private async listarMensajesDescifrados(
    idChat: number,
    tipoChat: 'privado' | 'grupo'
  ): Promise<Mensaje[]> {
    
    console.log(`🔓 Obteniendo mensajes del chat ${idChat} (${tipoChat})...`);
    
    const mensajes = await this.http.get<Mensaje[]>(
      `${this.API_URL}/chat/${idChat}`
    ).toPromise();

    if (!mensajes || mensajes.length === 0) {
      return [];
    }

    if (tipoChat === 'grupo') {
      console.log(`📝 Chat grupal: ${mensajes.length} mensajes (sin cifrado)`);
      return mensajes.map(m => ({
        ...m,
        contenidoDescifrado: m.contenido
      }));
    }

    const idUsuarioActual = this.authService.obtenerIdUsuarioActual();
    
    if (!idUsuarioActual) {
      throw new Error('Usuario no autenticado');
    }

    const participantes = await this.obtenerParticipantesDelChat(idChat, mensajes, idUsuarioActual);
    console.log('👥 Participantes del chat:', participantes);

    const mensajesDescifrados = await Promise.all(
      mensajes.map(async (mensaje) => {
        
        // ✅ DESCIFRAR TEXTO
        let contenidoDescifrado = mensaje.contenido;
        
        if (mensaje.cifrado && this.verificarSiEstaCifrado(mensaje.contenido)) {
          contenidoDescifrado = await this.descifrarContenidoMensaje(
            mensaje, 
            idUsuarioActual, 
            participantes
          );
        }

        // ✅ DESCIFRAR ARCHIVO (si tiene y está cifrado)
        let rutaArchivoDescifrado: string | undefined = undefined;

        if (mensaje.archivo) {
          if (mensaje.cifrado) {
            // Solo descifrar si está marcado como cifrado
            console.log(`🔓 Descifrando archivo del mensaje ${mensaje.idMensaje}...`);
            rutaArchivoDescifrado = await this.descifrarArchivoMensaje(mensaje);
            
            if (!rutaArchivoDescifrado) {
              console.error(`❌ No se pudo descifrar archivo del mensaje ${mensaje.idMensaje}`);
            }
          } else {
            // Archivo sin cifrar - usar URL directa
            const FILE_URL_BASE = 'http://localhost:8181';
            let url = mensaje.archivo.rutaArchivo;
            
            if (!url.startsWith('http')) {
              if (!url.startsWith('/')) {
                url = '/' + url;
              }
              url = `${FILE_URL_BASE}${url}`;
            }
            
            rutaArchivoDescifrado = url;
          }
        }

        return {
          ...mensaje,
          contenidoDescifrado: contenidoDescifrado,
          archivo: mensaje.archivo ? {
            ...mensaje.archivo,
            rutaArchivoDescifrado: rutaArchivoDescifrado || mensaje.archivo.rutaArchivo
          } : undefined
        };
      })
    );

    console.log(`✅ ${mensajesDescifrados.length} mensajes procesados`);

    return mensajesDescifrados;
  }


  /**
   * ✅ Descifrar contenido de texto del mensaje
   */
  private async descifrarContenidoMensaje(
    mensaje: Mensaje,
    idUsuarioActual: number,
    participantes: number[]
  ): Promise<string> {
    
    console.log('📋 Procesando mensaje:', {
      idMensaje: mensaje.idMensaje,
      idEmisor: mensaje.idEmisor,
      idDestinatario: mensaje.idDestinatario,
      idUsuarioActual: idUsuarioActual
    });

    let idOtroUsuario: number;

    if (mensaje.idEmisor === idUsuarioActual) {
      if (mensaje.idDestinatario) {
        idOtroUsuario = mensaje.idDestinatario;
        console.log(`✅ Mensaje PROPIO (nuevo) → Descifrar con usuario ${idOtroUsuario}`);
      } else {
        idOtroUsuario = participantes.find(id => id !== idUsuarioActual) || 0;
        console.log(`⚠️ Mensaje PROPIO (antiguo) → Inferir destinatario: ${idOtroUsuario}`);
      }
    } else {
      idOtroUsuario = mensaje.idEmisor;
      console.log(`✅ Mensaje AJENO → Descifrar con usuario ${idOtroUsuario} (emisor)`);
    }

    if (!idOtroUsuario) {
      console.error(`❌ No se pudo determinar el otro usuario`);
      return '[Error: destinatario desconocido]';
    }

    try {
      const contenidoDescifrado = await this.mensajeCrypto.descifrarMensaje(
        mensaje.contenido,
        idOtroUsuario
      );

      return contenidoDescifrado;
      
    } catch (error) {
      console.error(`❌ Error al descifrar:`, error);
      return '[Reinicia sesión para descifrar]';
    }
  }

  private async obtenerParticipantesDelChat(
    idChat: number,
    mensajes: Mensaje[],
    idUsuarioActual: number
  ): Promise<number[]> {
    
    const idsUnicos = new Set<number>();
    
    mensajes.forEach(m => {
      idsUnicos.add(m.idEmisor);
      if (m.idDestinatario) {
        idsUnicos.add(m.idDestinatario);
      }
    });

    return Array.from(idsUnicos);
  }

  private verificarSiEstaCifrado(contenido: string): boolean {
    if (!contenido || contenido.length < 20) {
      return false;
    }

    const base64Regex = /^[A-Za-z0-9+/]+=*$/;
    return base64Regex.test(contenido);
  }


// ---------------------- ARCHIVOS -----------------------------

/**
 * ✅ Enviar mensaje CON ARCHIVO CIFRADO
 */
  enviarMensajeConArchivoCifrado(
    idChat: number | null,
    archivo: File,
    idDestinatario: number
  ): Observable<Mensaje> {
    return from(this.enviarArchivoCifradoAlChat(idChat, archivo, idDestinatario));
  }

  /**
 * ✅ Enviar mensaje CON ARCHIVO (SIN CIFRAR)
  */
  enviarMensajeConArchivo(
    idChat: number | null,
    archivo: File
  ): Observable<Mensaje> {
    return from(this.enviarArchivoAlChat(idChat, archivo));
  }

  // NUEVO 07/02 11:00 PM

  private async enviarArchivoCifradoAlChat(
    idChat: number | null,
    archivo: File,
    idDestinatario: number
  ): Promise<Mensaje> {
    
    console.log(`🔒 Cifrando y subiendo archivo: ${archivo.name}...`);
    
    // 1. Cifrar archivo
    const archivoCifrado = await this.archivoCrypto.cifrarArchivo(archivo, idDestinatario);

    // 2. Subir archivo cifrado
    const formData = new FormData();
    formData.append('file', archivoCifrado, archivo.name); 

    const respuestaArchivo = await this.http.post<any>(
      'http://localhost:8181/api/archivos/upload',
      formData
    ).toPromise();
    
    // 3. Metadata CON tipo original
    const metadata = {
      nombreOriginal: archivo.name,
      tipoOriginal: archivo.type,  // ✅ CRÍTICO: Guardar tipo original
      sizeOriginal: archivo.size
    };

    // 4. Request al backend
    const request = {
      idChat: idChat,
      contenido: `📎 ${archivo.name}`,
      tipoContenido: archivo.type.startsWith('image/') ? 'imagen' : 'archivo',
      urlArchivo: respuestaArchivo.rutaArchivo,
      nombreArchivo: archivo.name,
      idDestinatario: idDestinatario,
      metadata: JSON.stringify(metadata)  // ✅ Incluir metadata
    };

    const mensaje = await this.http.post<Mensaje>(
      this.API_URL,
      request
    ).toPromise();

    console.log('✅ Mensaje con archivo cifrado guardado en BD');

    // 🔥 TRUCO VISUAL: Mostrar archivo local inmediatamente
    if (mensaje && mensaje.archivo) {
      const urlLocal = URL.createObjectURL(archivo);
      mensaje.archivo.rutaArchivoDescifrado = urlLocal;
      mensaje.contenidoDescifrado = mensaje.contenido;
    }

    return mensaje!;
  }

  // para archivo no cifrado

  private async enviarArchivoAlChat(
    idChat: number | null,
    archivo: File
  ): Promise<Mensaje> {
    
    console.log(`📎 Subiendo archivo: ${archivo.name}...`);
    
    // 1. Subir archivo al servidor
    const formData = new FormData();
    formData.append('file', archivo);

    const respuestaArchivo = await this.http.post<any>(
      'http://localhost:8181/api/archivos/upload',
      formData
    ).toPromise();
    
    if (!respuestaArchivo) {
      throw new Error('Error al subir archivo');
    }

    console.log('✅ Archivo subido:', respuestaArchivo);

    // 2. Crear request con datos del archivo
    const request = {
      idChat: idChat,
      contenido: `Archivo: ${archivo.name}`, // Descripción simple
      tipoContenido: archivo.type.startsWith('image/') ? 'imagen' : 'archivo',
      urlArchivo: respuestaArchivo.rutaArchivo,
      nombreArchivo: respuestaArchivo.nombreArchivo
    };

    // 3. Enviar mensaje al backend
    const mensaje = await this.http.post<Mensaje>(
      this.API_URL,
      request
    ).toPromise();

    console.log('✅ Mensaje con archivo enviado');

    return mensaje!;
  }


  /**
   * ✅ Descifrar archivo al cargar mensajes (CORREGIDO)
   */
  async descifrarArchivoMensaje(mensaje: Mensaje): Promise<string> {
    
    if (!mensaje.archivo || !mensaje.archivo.rutaArchivo) {
      console.warn('⚠️ Mensaje sin archivo');
      return '';
    }

    try {
      // 1. Construir URL Absoluta
      let urlArchivo = mensaje.archivo.rutaArchivo;
      const FILE_URL_BASE = 'http://localhost:8181';

      if (!urlArchivo.startsWith('http')) {
        if (!urlArchivo.startsWith('/')) {
          urlArchivo = '/' + urlArchivo;
        }
        urlArchivo = `${FILE_URL_BASE}${urlArchivo}`;
      }

      console.log(`⬇️ Descargando archivo cifrado: ${urlArchivo}`);

      // 2. Descargar archivo con autenticación
      const blob = await this.http.get(urlArchivo, { 
        responseType: 'blob' 
      }).toPromise();

      if (!blob) {
        throw new Error('El archivo descargado está vacío');
      }

      console.log(`✅ Archivo descargado: ${blob.size} bytes`);

      // 3. Obtener metadata del archivo
      let tipoOriginal = mensaje.archivo.tipoArchivo;
      
      // ✅ NUEVO: Intentar extraer del metadata si existe
      if (mensaje.metadata) {
        try {
          const meta = JSON.parse(mensaje.metadata);
          if (meta.tipoOriginal) {
            tipoOriginal = meta.tipoOriginal;
          }
        } catch (e) {
          console.warn('No se pudo parsear metadata');
        }
      }

      console.log(`🔓 Descifrando con tipo: ${tipoOriginal}`);

      // 4. Descifrar archivo
      const blobDescifrado = await this.archivoCrypto.descifrarArchivo(
        blob,
        mensaje.idEmisor,
        tipoOriginal
      );

      console.log(`✅ Archivo descifrado: ${blobDescifrado.size} bytes`);

      // 5. Crear URL temporal
      const urlTemporal = URL.createObjectURL(blobDescifrado);

      console.log(`✅ URL temporal creada: ${urlTemporal}`);

      return urlTemporal;

    } catch (error) {
      console.error('❌ Error al descifrar archivo:', error);
      
      // ✅ NUEVO: Mostrar error específico
      if (error instanceof Error) {
        alert(`Error al descifrar archivo: ${error.message}`);
      }
      
      return '';
    }
  }


}
