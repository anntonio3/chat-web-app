import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ChatService } from '../../../core/services/chat.service';
import { Chat } from '../../../core/models/chat.model';
import { AuthService } from '../../../core/services/auth.service';
import { Subscription } from 'rxjs';
import { WebsocketService } from '../../../core/services/websocket.services';

@Component({
  selector: 'app-chat-list',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './chat-list.component.html',
  styleUrl: './chat-list.component.css'
})
export class ChatListComponent implements OnInit, OnDestroy {

  chats: Chat[] = [];
  cargando = false;
  error: string | null = null;

  private wsSubscription?: Subscription;

  constructor(
    private chatService: ChatService,
    private authService: AuthService,
    private router: Router,
    private websocketService: WebsocketService
  ) {}

  ngOnInit(): void {
    this.cargarChats();
    this.suscribirseAActualizaciones();
  }

  cargarChats(): void {
    this.cargando = true;
    this.error = null;

    this.chatService.listarMisChats().subscribe({
      next: (data) => {
        this.chats = data;
        this.cargando = false;
        console.log('Chats cargados:', data);
      },
      error: (err) => {
        console.error('Error al cargar chats:', err);
        this.error = 'No se pudieron cargar los chats';
        this.cargando = false;
      }
    });
  }

  abrirChat(chat: Chat): void {
    // Navegación simple
    this.router.navigate(['/chat', chat.idChat]);
  }


  /**
   * Formatea la fecha del último mensaje
   */
  formatearFecha(fecha: string | undefined): string {
    if (!fecha) return '';
    
    const date = new Date(fecha);
    const ahora = new Date();
    const diff = ahora.getTime() - date.getTime();
    const dias = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (dias === 0) {
      // Hoy: mostrar hora
      return date.toLocaleTimeString('es-MX', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } else if (dias === 1) {
      return 'Ayer';
    } else if (dias < 7) {
      return date.toLocaleDateString('es-MX', { weekday: 'short' });
    } else {
      return date.toLocaleDateString('es-MX', { 
        day: '2-digit', 
        month: '2-digit' 
      });
    }
  }

  /**
   * Trunca el último mensaje si es muy largo
   */
  truncarMensaje(mensaje: string | undefined, max: number = 40): string {
    if (!mensaje) return 'Sin mensajes';
    return mensaje.length > max 
      ? mensaje.substring(0, max) + '...' 
      : mensaje;
  }

  cerrarSesion(): void {
    if (confirm('¿Estás seguro de que quieres cerrar sesión?')) {
      
      this.authService.logout().subscribe({
        next: () => {
          console.log('Sesión cerrada correctamente');
          this.router.navigate(['/login']);
        },
        error: (err) => {
          console.error('Error al cerrar sesión:', err);
          
          // Aunque falle en el backend, limpiamos el frontend
          this.router.navigate(['/login']);
        }
      });
    }
  }


  /**
   * ✅ NUEVO: Suscribirse a actualizaciones de WebSocket
   */
  private suscribirseAActualizaciones(): void {
    this.wsSubscription = this.websocketService.actualizarChats$.subscribe(notificacion => {
      if (notificacion && notificacion.idChat) {
        console.log('🔄 Actualizando chat:', notificacion.idChat);
        
        // Recargar solo el chat específico
        this.actualizarChatEspecifico(notificacion.idChat);
      }
    });
  }


  /**
   * ✅ NUEVO: Actualizar un chat específico
   */
  private actualizarChatEspecifico(idChat: number): void {
    this.chatService.obtenerChatPorId(idChat).subscribe({
      next: (chatActualizado) => {
        // Buscar el chat en la lista
        const index = this.chats.findIndex(c => c.idChat === idChat);
        
        if (index !== -1) {
          // Actualizar chat existente
          this.chats[index] = chatActualizado;
          console.log('✅ Chat actualizado:', idChat);
        } else {
          // Agregar nuevo chat (si no existía)
          this.chats.unshift(chatActualizado);
          console.log('✅ Nuevo chat agregado:', idChat);
        }

        // ✅ Reordenar por último mensaje
        this.ordenarChats();
      },
      error: (err) => {
        console.error('❌ Error al actualizar chat:', err);
      }
    });
  }

  /**
   * ✅ NUEVO: Ordenar chats por fecha del último mensaje
   */
  private ordenarChats(): void {
    this.chats.sort((a, b) => {
      const fechaA = a.fechaUltimoMensaje ? new Date(a.fechaUltimoMensaje).getTime() : 0;
      const fechaB = b.fechaUltimoMensaje ? new Date(b.fechaUltimoMensaje).getTime() : 0;
      return fechaB - fechaA;
    });
  }

  ngOnDestroy(): void {
    this.wsSubscription?.unsubscribe();
  }

}
