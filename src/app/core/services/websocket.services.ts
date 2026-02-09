import { Injectable, inject } from '@angular/core';
import { Client, StompSubscription, IMessage } from '@stomp/stompjs';
import { BehaviorSubject, Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { Mensaje } from '../models/mensaje.model';
import { TokenService } from './token.service';
import { MensajeCryptoService } from './mensaje-crypto.service';
import { ArchivoCryptoService } from './archivo-crypto.service';

export interface NotificacionWS {
  tipo: string;
  idUsuario?: number;
  nombreUsuario?: string;
  estado?: string;
  idMensaje?: number;
  idChat?: number;
  timestamp?: number;
}

@Injectable({
  providedIn: 'root'
})
export class WebsocketService {

  // ✅ Angular 18: Usar inject()
  private tokenService = inject(TokenService);
  private authService = inject(AuthService);
  private mensajeCrypto = inject(MensajeCryptoService);  
  private archivoCrypto = inject(ArchivoCryptoService); 

  private stompClient: Client | null = null;
  private subscriptions: Map<string, StompSubscription> = new Map();

  // Observables
  private mensajesSubject = new BehaviorSubject<Mensaje | null>(null);
  private estadosSubject = new BehaviorSubject<NotificacionWS | null>(null);
  private typingSubject = new BehaviorSubject<NotificacionWS | null>(null);
  private estadosMensajeSubject = new BehaviorSubject<NotificacionWS | null>(null);
  private conexionSubject = new BehaviorSubject<boolean>(false);
  private actualizarChatsSubject = new BehaviorSubject<NotificacionWS | null>(null);

  public mensajes$ = this.mensajesSubject.asObservable();
  public estados$ = this.estadosSubject.asObservable();
  public typing$ = this.typingSubject.asObservable();
  public estadosMensaje$ = this.estadosMensajeSubject.asObservable();
  public conexion$ = this.conexionSubject.asObservable();
  public actualizarChats$ = this.actualizarChatsSubject.asObservable(); //nuevo

  /**
   * ✅ Conectar a WebSocket (WebSocket nativo)
   */
  conectar(): void {
    if (this.stompClient?.connected) {
      console.log('⚠️ Ya conectado a WebSocket');
      return;
    }

    const token = this.tokenService.obtenerToken();
    
    if (!token) {
      console.error('❌ Sin token JWT');
      return;
    }

    console.log('🔌 Conectando a WebSocket...');

    this.stompClient = new Client({
      brokerURL: 'ws://localhost:8181/ws',
      
      connectHeaders: {
        'Authorization': `Bearer ${token}`
      },

      debug: (str) => {
        // console.log('🔍 STOMP:', str);
      },

      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,

      onConnect: (frame) => {
        console.log('✅ WebSocket conectado');
        this.conexionSubject.next(true);
        this.suscribirseACanales();
      },

      onStompError: (frame) => {
        console.error('❌ Error STOMP:', frame.headers['message']);
        this.conexionSubject.next(false);
      },

      onWebSocketError: (event) => {
        console.error('❌ Error WebSocket:', event);
      },

      onWebSocketClose: (event) => {
        console.log('❌ WebSocket cerrado');
        this.conexionSubject.next(false);
      }
    });

    this.stompClient.activate();
  }

  /**
   * ✅ Suscribirse a canales
   */
  private suscribirseACanales(): void {
    if (!this.stompClient?.connected) {
      console.error('❌ Cliente no conectado al intentar suscribirse');
      return;
    }

    const idUsuario = this.authService.obtenerIdUsuarioActual();

    if (!idUsuario) {
      console.error('❌ Sin ID de usuario para suscripciones');
      return;
    }

    console.log('📡 Suscribiendo a canales para usuario:', idUsuario);

    try {

      // 1. Mensajes personales (CON DESCIFRADO)
      this.suscribirse(
        `/user/${idUsuario}/queue/mensajes`,
        async (mensaje: IMessage) => {
          console.log('📨 Mensaje recibido:', mensaje.body);
          
          try {
            const data: Mensaje = JSON.parse(mensaje.body);
            
            // ✅ DESCIFRAR si está cifrado
            if (data.cifrado) {
              const idOtroUsuario = data.idEmisor === idUsuario 
                ? data.idDestinatario 
                : data.idEmisor;
              
              if (idOtroUsuario) {
                console.log(`🔓 Descifrando mensaje con usuario ${idOtroUsuario}...`);
                
                // ✅ CRÍTICO: Solo descifrar TEXTO si NO es archivo
                if (data.tipoMensaje === 'texto' || !data.archivo) {
                  // Descifrar texto
                  const textoDescifrado = await this.mensajeCrypto.descifrarMensaje(
                    data.contenido,
                    idOtroUsuario
                  );
                  
                  data.contenidoDescifrado = textoDescifrado;
                  console.log('✅ Texto descifrado:', textoDescifrado);
                } else {
                  // Es archivo: el contenido es solo descripción, no cifrarlo
                  data.contenidoDescifrado = data.contenido;
                }
                
                // ✅ Descifrar archivo si existe
                if (data.archivo && data.archivo.rutaArchivo) {
                  console.log('🔓 Descifrando archivo...');
                  
                  try {
                    const urlDescifrada = await this.descifrarArchivo(
                      data.archivo.rutaArchivo,
                      data.idEmisor,
                      data.archivo.tipoArchivo,
                      data.metadata
                    );
                    
                    if (urlDescifrada) {
                      data.archivo.rutaArchivoDescifrado = urlDescifrada;
                      console.log('✅ Archivo descifrado:', urlDescifrada);
                    } else {
                      console.error('❌ No se pudo descifrar el archivo');
                    }
                  } catch (error) {
                    console.error('❌ Error al descifrar archivo:', error);
                  }
                }
              } else {
                console.error('❌ No se pudo determinar el otro usuario');
                data.contenidoDescifrado = '[Error al descifrar]';
              }
            } else {
              // Mensaje sin cifrar (grupo)
              data.contenidoDescifrado = data.contenido;
            }
            
            // Emitir mensaje descifrado
            this.mensajesSubject.next(data);
            
          } catch (error) {
            console.error('❌ Error al procesar mensaje:', error);
          }
        }
      );

      // 2. Estados de usuarios
      this.suscribirse(
        '/topic/estados',
        (mensaje: IMessage) => {
          const notificacion: NotificacionWS = JSON.parse(mensaje.body);
          console.log('🔔 Cambio estado:', notificacion);
          this.estadosSubject.next(notificacion);
        }
      );

      // 3. Estados de mensajes
      this.suscribirse(
        `/user/${idUsuario}/queue/estados-mensaje`,
        (mensaje: IMessage) => {
          const notificacion: NotificacionWS = JSON.parse(mensaje.body);
          console.log('✓✓ Estado mensaje:', notificacion);
          this.estadosMensajeSubject.next(notificacion);
        }
      );

      // ✅ 4. NUEVO: Actualizaciones de lista de chats
      this.suscribirse(
        `/user/${idUsuario}/queue/chats`,
        (mensaje: IMessage) => {
          const notificacion: NotificacionWS = JSON.parse(mensaje.body);
          console.log('🔄 Actualización de chat:', notificacion);
          this.actualizarChatsSubject.next(notificacion);
        }
      );

      console.log('✅ Suscrito a todos los canales correctamente');
      
    } catch (error) {
      console.error('❌ Error al suscribirse a canales:', error);
    }
  }

  /**
   * ✅ Suscribirse a chat específico
   */
  suscribirseAChat(idChat: number): void {
    if (!this.stompClient?.connected) {
      console.warn('⚠️ No conectado, esperando...');
      
      // Esperar conexión
      const sub = this.conexion$.subscribe(conectado => {
        if (conectado) {
          this.suscribirseAChatInterno(idChat);
          sub.unsubscribe();
        }
      });
      
      return;
    }

    this.suscribirseAChatInterno(idChat);
  }


  /**
   * ✅ Desuscribirse de chat
   */
  desuscribirseDeChat(idChat: number): void {
    this.desuscribirse(`/topic/chat/${idChat}`);
    this.desuscribirse(`/topic/chat/${idChat}/typing`);
  }

  /**
   * ✅ Enviar typing
   */
  enviarTyping(idChat: number): void {
    if (!this.stompClient?.connected) return;

    this.stompClient.publish({
      destination: '/app/chat/typing',
      body: JSON.stringify({ chatId: idChat })
    });
  }

  /**
   * ✅ Marcar como recibido
   */
  marcarComoRecibido(idMensaje: number): void {
    if (!this.stompClient?.connected) return;

    this.stompClient.publish({
      destination: '/app/chat/recibido',
      body: JSON.stringify(idMensaje)
    });
  }

  /**
   * ✅ Marcar como leído
   */
  marcarComoLeido(idMensaje: number): void {
    if (!this.stompClient?.connected) return;

    this.stompClient.publish({
      destination: '/app/chat/leido',
      body: JSON.stringify(idMensaje)
    });
  }

  /**
   * ✅ Marcar chat como leído
   */
  marcarChatComoLeido(idChat: number): void {
    if (!this.stompClient?.connected) return;

    this.stompClient.publish({
      destination: '/app/chat/marcar-leido',
      body: JSON.stringify(idChat)
    });
  }

  /**
   * ✅ Desconectar
   */
  desconectar(): void {
    if (this.stompClient) {
      this.subscriptions.forEach((sub) => sub.unsubscribe());
      this.subscriptions.clear();
      
      this.stompClient.deactivate();
      this.stompClient = null;
      
      this.conexionSubject.next(false);
      console.log('❌ Desconectado de WebSocket');
    }
  }

  /**
   * Helper: Suscribirse
   */
  private suscribirse(destination: string, callback: (mensaje: IMessage) => void): void {
    if (!this.stompClient?.connected) return;

    const subscription = this.stompClient.subscribe(destination, callback);
    this.subscriptions.set(destination, subscription);
    console.log(`✅ Suscrito a: ${destination}`);
  }

  /**
   * Helper: Desuscribirse
   */
  private desuscribirse(destination: string): void {
    const subscription = this.subscriptions.get(destination);
    
    if (subscription) {
      subscription.unsubscribe();
      this.subscriptions.delete(destination);
      console.log(`❌ Desuscrito de: ${destination}`);
    }
  }

  /**
   * ✅ Estado de conexión
   */
  estaConectado(): boolean {
    return this.stompClient?.connected || false;
  }


  /**
   *  NUEVO: Descifrar archivo (similar a mensaje.service.ts)
   */
  private async descifrarArchivo(
    rutaArchivo: string,
    idEmisor: number,
    tipoArchivo: string,
    metadata?: string
  ): Promise<string> {
    
    try {
      // 1. Construir URL absoluta
      let urlArchivo = rutaArchivo;
      const FILE_URL_BASE = 'http://localhost:8181';

      if (!urlArchivo.startsWith('http')) {
        if (!urlArchivo.startsWith('/')) {
          urlArchivo = '/' + urlArchivo;
        }
        urlArchivo = `${FILE_URL_BASE}${urlArchivo}`;
      }

      console.log(`⬇️ Descargando archivo: ${urlArchivo}`);

      // 2. Descargar archivo
      const response = await fetch(urlArchivo, {
        headers: {
          'Authorization': `Bearer ${this.tokenService.obtenerToken()}`
        }
      });

      if (!response.ok) {
        throw new Error('Error al descargar archivo');
      }

      const blob = await response.blob();

      // 3. Obtener tipo original del metadata
      let tipoOriginal = tipoArchivo;
      
      if (metadata) {
        try {
          const meta = JSON.parse(metadata);
          if (meta.tipoOriginal) {
            tipoOriginal = meta.tipoOriginal;
          }
        } catch (e) {
          console.warn('⚠️ No se pudo parsear metadata');
        }
      }

      // 4. Descifrar
      const blobDescifrado = await this.archivoCrypto.descifrarArchivo(
        blob,
        idEmisor,
        tipoOriginal
      );

      // 5. Crear URL temporal
      const urlTemporal = URL.createObjectURL(blobDescifrado);

      return urlTemporal;

    } catch (error) {
      console.error('❌ Error al descifrar archivo:', error);
      return '';
    }
  }


  /**
   * ✅ Suscribirse a chat específico (CON DESCIFRADO para grupos)
   */
  private suscribirseAChatInterno(idChat: number): void {
    const canalMensajes = `/topic/chat/${idChat}`;
    const canalTyping = `/topic/chat/${idChat}/typing`;

    try {
      // Mensajes del chat grupal
      if (!this.subscriptions.has(canalMensajes)) {
        this.suscribirse(canalMensajes, async (mensaje: IMessage) => {
          console.log('📨 Mensaje grupo (cifrado):', mensaje.body);
          
          try {
            const data: Mensaje = JSON.parse(mensaje.body);
            
            // Los mensajes de grupo generalmente NO están cifrados
            // Pero si tu implementación los cifra, aquí los descifras
            data.contenidoDescifrado = data.contenido;
            
            this.mensajesSubject.next(data);
            
          } catch (error) {
            console.error('❌ Error al procesar mensaje de grupo:', error);
          }
        });
      }

      // Typing
      if (!this.subscriptions.has(canalTyping)) {
        this.suscribirse(canalTyping, (mensaje: IMessage) => {
          const notificacion: NotificacionWS = JSON.parse(mensaje.body);
          console.log('✍️ Escribiendo:', notificacion);
          this.typingSubject.next(notificacion);
        });
      }
    } catch (error) {
      console.error('❌ Error al suscribirse al chat:', error);
    }
  }

}
