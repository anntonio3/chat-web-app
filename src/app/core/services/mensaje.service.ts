import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from } from 'rxjs';

import { Mensaje, EnviarMensajeRequest } from '../models/mensaje.model';
import { MensajeCryptoService } from './mensaje-crypto.service';
import { AuthService } from './auth.service';
import { ChatService } from './chat.service';

@Injectable({
  providedIn: 'root'
})
export class MensajeService {

  private readonly API_URL = 'http://localhost:8181/api/mensajes';

  constructor(
    private http: HttpClient,
    private mensajeCrypto: MensajeCryptoService,
    private authService: AuthService,
    private chatService: ChatService  // ✅ Para obtener info del chat
  ) {}

  
  // ✅ Enviar mensaje (CIFRADO)
  
  enviarMensaje(
    idChat: number,
    texto: string,
    idDestinatario: number
  ): Observable<Mensaje> {
    return from(this.enviarMensajeCifrado(idChat, texto, idDestinatario));
  }

  private async enviarMensajeCifrado(
    idChat: number,
    texto: string,
    idDestinatario: number
  ): Promise<Mensaje> {
    
    console.log(`🔒 Cifrando mensaje para usuario ${idDestinatario}...`);
    
    // 1. Cifrar el mensaje
    const textoCifrado = await this.mensajeCrypto.cifrarMensaje(texto, idDestinatario);

    // 2. Crear request
    const request: EnviarMensajeRequest = {
      idChat: idChat,
      contenido: textoCifrado,  // ✅ Contenido cifrado
      tipoContenido: 'texto'
    };

    // 3. Enviar al backend
    const mensaje = await this.http.post<Mensaje>(
      this.API_URL,
      request
    ).toPromise();

    console.log('✅ Mensaje cifrado enviado al servidor');

    return mensaje!;
  }

  
  // ✅ Listar mensajes de un chat (DESCIFRADOS)
  
  listarMensajes(idChat: number): Observable<Mensaje[]> {
    return from(this.listarMensajesDescifrados(idChat));
  }

  private async listarMensajesDescifrados(idChat: number): Promise<Mensaje[]> {
    
    console.log(`🔓 Obteniendo mensajes cifrados del chat ${idChat}...`);
    
    // 1. Obtener mensajes cifrados del backend
    const mensajes = await this.http.get<Mensaje[]>(
      `${this.API_URL}/chat/${idChat}`
    ).toPromise();

    if (!mensajes || mensajes.length === 0) {
      return [];
    }

    // 2. Obtener ID del usuario actual
    const idUsuarioActual = this.authService.obtenerIdUsuarioActual();
    
    if (!idUsuarioActual) {
      throw new Error('Usuario no autenticado');
    }

    // 3. Descifrar cada mensaje
    const mensajesDescifrados = await Promise.all(
      mensajes.map(async (mensaje) => {
        
        // Determinar el ID del otro usuario
        // Si yo envié el mensaje, el "otro" es el destinatario
        // Si yo recibí el mensaje, el "otro" es el emisor
        const idOtroUsuario = mensaje.idEmisor === idUsuarioActual
          ? await this.obtenerIdDestinatarioDelMensaje(mensaje, idChat)
          : mensaje.idEmisor;

        try {
          // Descifrar contenido
          const contenidoDescifrado = await this.mensajeCrypto.descifrarMensaje(
            mensaje.contenido,
            idOtroUsuario
          );

          return {
            ...mensaje,
            contenidoDescifrado: contenidoDescifrado
          };
          
        } catch (error) {
          console.error(`❌ Error al descifrar mensaje ${mensaje.idMensaje}:`, error);
          return {
            ...mensaje,
            contenidoDescifrado: '[Error al descifrar mensaje]'
          };
        }
      })
    );

    console.log(`✅ ${mensajesDescifrados.length} mensajes descifrados`);

    return mensajesDescifrados;
  }

  
  // ✅ Obtener ID del destinatario de un mensaje que YO ENVIÉ
  
  private async obtenerIdDestinatarioDelMensaje(
    mensaje: Mensaje,
    idChat: number
  ): Promise<number> {
    
    // Opción 1: Si el mensaje ya tiene el campo idDestinatario
    // return mensaje.idDestinatario;

    // Opción 2: Consultar detalles del chat
    try {
      const chat = await this.chatService.obtenerDetallesChat(idChat).toPromise();
      return chat?.idDestinatario || 0;
    } catch (error) {
      console.error('Error al obtener destinatario:', error);
      return 0;
    }
  }
}
