import { Component, OnInit, AfterViewChecked, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ChatService } from '../../../core/services/chat.service';
import { MensajeService } from '../../../core/services/mensaje.service';
import { TokenService } from '../../../core/services/token.service';

import { Chat } from '../../../core/models/chat.model';
import { Mensaje } from '../../../core/models/mensaje.model';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-chat-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-view.component.html',
  styleUrl: './chat-view.component.css'
})
export class ChatViewComponent implements OnInit, AfterViewChecked {

  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;

  idChat!: number;
  chat: Chat | null = null;
  mensajes: Mensaje[] = [];
  idDestinatario!: number;  
  tipoChat: 'PRIVADO' | 'GRUPAL' = 'PRIVADO';  
  
  // Input de mensaje
  nuevoMensaje = '';
  
  // Estados
  cargando = false;
  cargandoMensajes = false;
  enviando = false;
  error: string | null = null;

  // Para auto-scroll
  private shouldScrollToBottom = false;

  // ID del usuario actual (para diferenciar mensajes propios)
  idUsuarioActual: number | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private chatService: ChatService,
    private mensajeService: MensajeService,
    private tokenService: TokenService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // Obtener ID del chat desde la ruta
    this.route.params.subscribe(params => {
      this.idChat = +params['id'];
      
      // Obtener idDestinatario y tipoChat de queryParams
      this.route.queryParams.subscribe(params => {
        this.idDestinatario = Number(params['idDestinatario']) || 0;
        this.tipoChat = params['tipoChat'] || 'PRIVADO';
      });

      this.cargarChat();
      this.cargarMensajes();
    });

  }

  ngAfterViewChecked(): void {
    // Auto-scroll al fondo cuando se cargan mensajes
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  /**
   * Cargar información del chat
   */
  cargarChat(): void {
    this.cargando = true;

    this.chatService.obtenerChatPorId(this.idChat).subscribe({
      next: (data) => {
        this.chat = data;
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al cargar chat:', err);
        this.error = 'No se pudo cargar el chat';
        this.cargando = false;
      }
    });
  }


  cargarMensajes(): void {
    this.cargandoMensajes = true;

    //  CAMBIO: usar listarMensajes en lugar de obtenerMensajesDeChat
    this.mensajeService.listarMensajes(this.idChat).subscribe({
      next: (data: Mensaje[]) => {  // ✅ Tipo explícito
        this.mensajes = data;
        this.cargandoMensajes = false;
        this.shouldScrollToBottom = true;
        console.log('📥 Mensajes cargados:', data);
      },
      error: (err) => {
        console.error('Error al cargar mensajes:', err);
        this.error = 'No se pudieron cargar los mensajes';
        this.cargandoMensajes = false;
      }
    });
  }

  /**
   * Enviar mensaje
   */
  async enviarMensaje(): Promise<void> {
    if (!this.nuevoMensaje.trim()) {
      return;
    }

    if (!this.idDestinatario) {
      alert('Error: No se pudo identificar el destinatario');
      return;
    }

    this.enviando = true;

    try {
      // El servicio ya cifra automáticamente el mensaje
      const mensaje = await this.mensajeService.enviarMensaje(
        this.idChat,
        this.nuevoMensaje.trim(),
        this.idDestinatario
      ).toPromise();

      console.log('✅ Mensaje enviado y cifrado:', mensaje);

      // Agregar mensaje a la lista (con contenido descifrado)
      if (mensaje) {
        this.mensajes.push({
          ...mensaje,
          contenidoDescifrado: this.nuevoMensaje.trim()  // Ya sabemos el texto original
        });
      }

      // Limpiar input
      this.nuevoMensaje = '';

      // Scroll al fondo
      this.shouldScrollToBottom = true;

    } catch (error) {
      console.error(' Error al enviar mensaje:', error);
      alert('No se pudo enviar el mensaje cifrado');
    } finally {
      this.enviando = false;
    }
  }

  /**
   * Verificar si un mensaje es del usuario actual
   */
  esMensajePropio(mensaje: Mensaje): boolean {
    const idUsuario = this.authService.obtenerIdUsuarioActual();
    return mensaje.idEmisor === idUsuario;
  }

  /**
   * Formatear hora del mensaje
   */
  formatearHora(fecha: string): string {
    const date = new Date(fecha);
    return date.toLocaleTimeString('es-MX', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }

  /**
   * Formatear fecha para separadores
   */
  formatearFecha(fecha: string): string {
    const date = new Date(fecha);
    const hoy = new Date();
    const ayer = new Date(hoy);
    ayer.setDate(ayer.getDate() - 1);

    // Resetear horas para comparación
    const fechaSinHora = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const hoySinHora = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const ayerSinHora = new Date(ayer.getFullYear(), ayer.getMonth(), ayer.getDate());

    if (fechaSinHora.getTime() === hoySinHora.getTime()) {
      return 'Hoy';
    } else if (fechaSinHora.getTime() === ayerSinHora.getTime()) {
      return 'Ayer';
    } else {
      return date.toLocaleDateString('es-MX', { 
        day: '2-digit', 
        month: 'long', 
        year: 'numeric' 
      });
    }
  }

  /**
   * Verificar si necesita mostrar separador de fecha
   */
  mostrarSeparadorFecha(index: number): boolean {
    if (index === 0) return true;

    const mensajeActual = new Date(this.mensajes[index].fechaEnvio);
    const mensajeAnterior = new Date(this.mensajes[index - 1].fechaEnvio);

    return mensajeActual.toDateString() !== mensajeAnterior.toDateString();
  }

  /**
   * Scroll automático al fondo
   */
  private scrollToBottom(): void {
    try {
      this.messagesContainer.nativeElement.scrollTop = 
        this.messagesContainer.nativeElement.scrollHeight;
    } catch(err) {
      console.error('Error al hacer scroll:', err);
    }
  }

  /**
   * Volver a la lista de chats
   */
  volver(): void {
    this.router.navigate(['/chats']);
  }

  /**
   * Manejar Enter para enviar mensaje
   */
  onKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.enviarMensaje();
    }
  }

  /**
 * Formatear tamaño de archivo
 */
formatearTamanio(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Obtener icono según estado del mensaje
 */
obtenerIconoEstado(estado: string): string {
  switch (estado) {
    case 'ENVIADO':
      return '✓';
    case 'RECIBIDO':
      return '✓✓';
    case 'LEIDO':
      return '✓✓';
    default:
      return '';
  }
}

}
