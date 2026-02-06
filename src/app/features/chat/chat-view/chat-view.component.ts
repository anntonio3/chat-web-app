import { Component, OnInit, AfterViewChecked, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ChatService } from '../../../core/services/chat.service';
import { MensajeService } from '../../../core/services/mensaje.service';
import { AuthService } from '../../../core/services/auth.service';

import { Chat } from '../../../core/models/chat.model';
import { Mensaje } from '../../../core/models/mensaje.model';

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
  
  // ✅ CRÍTICO: Diferenciar entre privado y grupo
  idDestinatario: number = 0;
  idGrupo: number = 0;
  tipoChat: 'privado' | 'grupo' = 'privado';
  
  // Input de mensaje
  nuevoMensaje = '';
  
  // Estados
  cargando = false;
  cargandoMensajes = false;
  enviando = false;
  error: string | null = null;

  // Para auto-scroll
  private shouldScrollToBottom = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private chatService: ChatService,
    private mensajeService: MensajeService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.idChat = +params['id'];
      
      console.log('📍 Parámetros de ruta:', { idChat: this.idChat });
      
      // ✅ Cargar chat primero para obtener tipo y destinatario
      this.cargarChat();
    });
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  /**
   * ✅ Cargar información del chat
   */
  cargarChat(): void {
    this.cargando = true;

    this.chatService.obtenerChatPorId(this.idChat).subscribe({
      next: (data) => {
        this.chat = data;
        
        console.log('💬 Chat cargado:', data);
        
        // ✅ Determinar tipo de chat --------------------------------------
        const tipo = data.tipoChat?.toLowerCase();

        this.tipoChat = tipo === 'grupal' ? 'grupo' : 'privado';

        
        // ✅ Extraer destinatario o grupo
        if (this.tipoChat === 'privado') {
          this.idDestinatario = data.idDestinatario || data.idContactoUsuario || 0;
          console.log('✅ Chat privado - idDestinatario:', this.idDestinatario);
        } else {
          this.idGrupo = data.idGrupo || 0;
          console.log('✅ Chat grupal - idGrupo:', this.idGrupo);
        }
        
        this.cargando = false;
        
        // ✅ Cargar mensajes DESPUÉS de saber el tipo
        this.cargarMensajes();
      },
      error: (err) => {
        console.error('Error al cargar chat:', err);
        this.error = 'No se pudo cargar el chat';
        this.cargando = false;
      }
    });
  }

  /**
   * ✅ Cargar mensajes (con tipo correcto)
   */
  cargarMensajes(): void {
    this.cargandoMensajes = true;
    this.error = null;

    this.mensajeService.listarMensajes(this.idChat, this.tipoChat).subscribe({
      next: (data: Mensaje[]) => {
        this.mensajes = data;
        this.cargandoMensajes = false;
        this.shouldScrollToBottom = true;
        console.log(`📥 ${data.length} mensajes cargados`);
      },
      error: (err) => {
        console.error('❌ Error al cargar mensajes:', err);
        this.error = 'No se pudieron cargar los mensajes';
        this.cargandoMensajes = false;
      }
    });
  }

  /**
   * ✅ Enviar mensaje
   */
  async enviarMensaje(): Promise<void> {
    if (!this.nuevoMensaje.trim()) {
      return;
    }

    // ✅ Validar según tipo de chat
    if (this.tipoChat === 'privado' && !this.idDestinatario) {
      alert('Error: No se pudo identificar el destinatario. Recarga la página.');
      return;
    }

    this.enviando = true;
    const textoOriginal = this.nuevoMensaje.trim();

    try {
      console.log(`📤 Enviando mensaje (${this.tipoChat})...`);
      
      const mensaje = await this.mensajeService.enviarMensaje(
        this.idChat,
        textoOriginal,
        this.idDestinatario,  // Se ignora si es grupo
        this.tipoChat
      ).toPromise();

      console.log('✅ Mensaje enviado');

      // Agregar a la lista local
      if (mensaje) {
        this.mensajes.push({
          ...mensaje,
          contenidoDescifrado: textoOriginal
        });
      }

      this.nuevoMensaje = '';
      this.shouldScrollToBottom = true;

    } catch (error) {
      console.error('❌ Error al enviar mensaje:', error);
      
      if (error instanceof Error) {
        alert(error.message);
      } else {
        alert('No se pudo enviar el mensaje. Verifica tu conexión.');
      }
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
