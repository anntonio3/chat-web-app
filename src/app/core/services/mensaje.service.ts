import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from } from 'rxjs';

import { Mensaje, EnviarMensajeRequest } from '../models/mensaje.model';
import { MensajeCryptoService } from './mensaje-crypto.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class MensajeService {

  private readonly API_URL = 'http://localhost:8181/api/mensajes';

  constructor(
    private http: HttpClient,
    private mensajeCrypto: MensajeCryptoService,
    private authService: AuthService
  ) {}

  
  // Enviar mensaje
  
  enviarMensaje(
    idChat: number,
    texto: string,
    idDestinatario: number,
    tipoChat: 'privado' | 'grupo' = 'privado'
  ): Observable<Mensaje> {
    return from(this.enviarMensajeCifrado(idChat, texto, idDestinatario, tipoChat));
  }

  private async enviarMensajeCifrado(
    idChat: number,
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
      idChat: idChat,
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
        
        if (!mensaje.cifrado || !this.verificarSiEstaCifrado(mensaje.contenido)) {
          return {
            ...mensaje,
            contenidoDescifrado: mensaje.contenido
          };
        }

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
          return {
            ...mensaje,
            contenidoDescifrado: '[Error: destinatario desconocido]'
          };
        }

        try {
          const contenidoDescifrado = await this.mensajeCrypto.descifrarMensaje(
            mensaje.contenido,
            idOtroUsuario
          );

          return {
            ...mensaje,
            contenidoDescifrado: contenidoDescifrado
          };
          
        } catch (error) {
          console.error(`❌ Error al descifrar:`, error);
          return {
            ...mensaje,
            contenidoDescifrado: '[Reinicia sesión para descifrar]'
          };
        }
      })
    );

    console.log(`✅ ${mensajesDescifrados.length} mensajes procesados`);

    return mensajesDescifrados;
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
}
