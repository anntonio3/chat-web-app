import { Component, OnInit, AfterViewChecked, ElementRef, ViewChild, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ChatService } from '../../../core/services/chat.service';
import { MensajeService } from '../../../core/services/mensaje.service';
import { AuthService } from '../../../core/services/auth.service';

import { Chat } from '../../../core/models/chat.model';
import { Mensaje } from '../../../core/models/mensaje.model';
import { WebsocketService } from '../../../core/services/websocket.services';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-chat-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-view.component.html',
  styleUrl: './chat-view.component.css'
})
export class ChatViewComponent implements OnInit, AfterViewChecked, OnDestroy {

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

  // webSocket
  private wsSubscriptions: Subscription[] = [];
  usuarioEscribiendo: string | null = null;
  private typingTimeout: any;

  // Para auto-scroll
  private shouldScrollToBottom = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private chatService: ChatService,
    private mensajeService: MensajeService,
    private authService: AuthService,
    private websocketService: WebsocketService
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      
      console.log('📍 Parámetros de ruta:', params);

      if (id && id !== 'nuevo') {
        // CASO 1: Chat existente
        this.idChat = +id;
        this.cargarChat();
        this.cargarMensajes();
        
      } else if (id === 'nuevo') {
        // CASO 2: Chat nuevo (no existe aún)
        this.manejarChatNuevo();
      }

      // Suscribirse a mensajes WebSocket
      this.suscribirseAWebSocket();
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
   * Manejar chat nuevo (que aún no existe en BD)
   */
  private manejarChatNuevo(): void {
    this.route.queryParams.subscribe(params => {
      
      const idDestinatario = params['idDestinatario'];
      const nombreContacto = params['nombreContacto'];
      const fotoContacto = params['fotoContacto'];
      
      if (!idDestinatario) {
        alert('Error: No se especificó el destinatario');
        this.router.navigate(['/chat']);
        return;
      }

      console.log('💬 Creando nuevo chat con usuario:', idDestinatario);

      // Configurar chat temporal (aún no existe en BD)
      this.idChat = 0; // Chat no existe todavía
      this.tipoChat = 'privado';
      this.idDestinatario = +idDestinatario;
      
      // Crear objeto Chat temporal para la UI
      this.chat = {
        idChat: 0,
        tipoChat: 'privado',
        nombreChat: nombreContacto || 'Contacto',
        urlFoto: fotoContacto || 'assets/default-avatar.png',
        estadoContacto: 'OFFLINE',
        ultimoMensaje: '',
        fechaUltimoMensaje: ''
      } as Chat;

      // No hay mensajes todavía
      this.mensajes = [];
      this.cargandoMensajes = false;
      
      console.log('✅ Chat temporal creado - listo para primer mensaje');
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
       //alert('Error: No se pudo identificar el destinatario. Recarga la página.');
      return;
    }

    this.enviando = true;
    const textoOriginal = this.nuevoMensaje.trim();

    try {
      console.log(`📤 Enviando mensaje (${this.tipoChat})...`);

      // Si idChat es 0, pasar null al backend para que cree el chat
      const idChatParaEnviar = this.idChat === 0 ? null : this.idChat;
      
      const mensaje = await this.mensajeService.enviarMensaje(
        idChatParaEnviar,  //  Puede ser null si es primer mensaje
        textoOriginal,
        this.idDestinatario,  // Se ignora si es grupo
        this.tipoChat
      ).toPromise();

      console.log('✅ Mensaje enviado');

      //  Si era chat nuevo, actualizar idChat con el creado
      if (this.idChat === 0 && mensaje?.idChat) {
        console.log(`✅ Chat creado con ID: ${mensaje.idChat}`);
        this.idChat = mensaje.idChat;
        
        // Redirigir a la URL correcta del chat
        this.router.navigate(['/chat', this.idChat], { replaceUrl: true });
      }

      // CAMBIO: Solo agregar si es PRIVADO
      // En grupos, WebSocket ya lo agregará
      if (this.tipoChat === 'privado' && mensaje) {
        this.mensajes.push({
          ...mensaje,
          contenidoDescifrado: textoOriginal
        });
        this.shouldScrollToBottom = true;
      }
      
      // Para grupos, no agregues aquí, espera a WebSocket

      this.nuevoMensaje = '';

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

  volver(): void {
    // Volver a la lista
    this.router.navigate(['/chats']);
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


  // ========== PROPIEDADES PARA ARCHIVOS ==========
  archivoSeleccionado: File | null = null;
  previsualizacionArchivo: string | null = null;

  // ========== MÉTODOS PARA ARCHIVOS ==========

  /**
   * ✅ Manejar selección de archivo
   */
  onFileSelected(event: any): void {
    const file = event.target.files[0];
    
    if (!file) {
      return;
    }

    // Validar tipo de archivo
    const tiposPermitidos = ['image/png', 'image/jpeg', 'image/jpg', 'application/pdf'];
    if (!tiposPermitidos.includes(file.type)) {
      alert('Solo se permiten imágenes (PNG, JPG) y archivos PDF');
      return;
    }

    // Validar tamaño (10MB máximo)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      alert('El archivo no debe superar 10MB');
      return;
    }

    this.archivoSeleccionado = file;

    // Crear previsualización para imágenes
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.previsualizacionArchivo = e.target.result;
      };
      reader.readAsDataURL(file);
    } else {
      this.previsualizacionArchivo = null;
    }

    console.log('📎 Archivo seleccionado:', file.name);
  }

  /**
   * ✅ Cancelar archivo seleccionado
   */
  cancelarArchivo(): void {
    this.archivoSeleccionado = null;
    this.previsualizacionArchivo = null;
  }

  /**
 * ✅ Enviar archivo CIFRADO
 */
  async enviarArchivo(): Promise<void> {
    if (!this.archivoSeleccionado) {
      return;
    }

    //  Validar destinatario (requerido para cifrado)
    if (this.tipoChat === 'privado' && !this.idDestinatario) {
      alert('Error: No se pudo identificar el destinatario');
      return;
    }

    this.enviando = true;

    try {
      console.log(`🔒 Enviando archivo CIFRADO: ${this.archivoSeleccionado.name}`);

      let mensaje: Mensaje | undefined;

      // Si idChat es 0, pasar null al backend
      const idChatParaEnviar = this.idChat === 0 ? null : this.idChat;

      if (this.tipoChat === 'privado') {
        // ✅ Enviar CIFRADO
        mensaje = await this.mensajeService.enviarMensajeConArchivoCifrado(
          idChatParaEnviar,  //  Puede ser null
          this.archivoSeleccionado,
          this.idDestinatario
        ).toPromise();
      } else {
        // Grupo: SIN cifrar (por ahora)
        mensaje = await this.mensajeService.enviarMensajeConArchivo(
          idChatParaEnviar,  // Puede ser null
          this.archivoSeleccionado
        ).toPromise();
      }

      console.log('✅ Archivo enviado');

      //  Si era chat nuevo, actualizar idChat
      if (this.idChat === 0 && mensaje?.idChat) {
        console.log(`✅ Chat creado con ID: ${mensaje.idChat}`);
        this.idChat = mensaje.idChat;
        this.router.navigate(['/chat', this.idChat], { replaceUrl: true });
      }

      if (mensaje) {
        this.mensajes.push(mensaje);
      }

      this.cancelarArchivo();
      this.shouldScrollToBottom = true;

    } catch (error) {
      console.error('❌ Error al enviar archivo:', error);
      alert('No se pudo enviar el archivo');
    } finally {
      this.enviando = false;
    }
  }


  /**
   * ✅ Abrir/Descargar archivo (CORREGIDO)
   */
  abrirArchivo(mensaje: Mensaje): void {
    if (!mensaje.archivo) {
      return;
    }

    const url = mensaje.archivo.rutaArchivoDescifrado || mensaje.archivo.rutaArchivo;
    const nombreArchivo = mensaje.archivo.nombreArchivo;
    const tipoArchivo = mensaje.archivo.tipoArchivo;

    console.log('📥 Abriendo archivo:', { url, nombreArchivo, tipoArchivo });

    // Para imágenes: abrir en nueva pestaña
    if (tipoArchivo && tipoArchivo.startsWith('image/')) {
      window.open(url, '_blank');
      return;
    }

    // Para otros archivos: forzar descarga
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo || 'archivo';
    
    // ✅ CRÍTICO: Agregar al DOM temporalmente para Safari/Firefox
    document.body.appendChild(a);
    a.click();
    
    // Limpiar después de un momento
    setTimeout(() => {
      document.body.removeChild(a);
      
      // Si es blob URL, liberar memoria
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    }, 100);
  }

  /**
   * ✅ Verificar si hay archivo o texto para enviar
   */
  puedeEnviar(): boolean {
    return (this.nuevoMensaje.trim().length > 0 || this.archivoSeleccionado !== null) && !this.enviando;
  }

  /**
   * ✅ Manejar envío (detecta si es archivo o texto)
   */
  async manejarEnvio(): Promise<void> {
    if (this.archivoSeleccionado) {
      await this.enviarArchivo();
    } else {
      await this.enviarMensaje();
    }
  }

  /**
 * ✅ Obtener icono del botón enviar
 */
  obtenerIconoBotonEnviar(): string {
    if (this.enviando) {
      return this.archivoSeleccionado ? '📤' : '🔒';
    }
    return '➤';
  }

  /**
   * ✅ Obtener título del botón enviar
   */
  obtenerTituloBotonEnviar(): string {
    if (this.enviando) {
      return this.archivoSeleccionado ? 'Enviando archivo cifrado...' : 'Cifrando mensaje...';
    }
    
    if (this.archivoSeleccionado) {
      return this.tipoChat === 'privado' 
        ? 'Enviar archivo cifrado' 
        : 'Enviar archivo';
    }
    
    return this.tipoChat === 'privado'
      ? 'Enviar mensaje cifrado'
      : 'Enviar mensaje';
  }


  // WEBSOCKET ----------------------------

  /**
   *  Suscribirse a eventos de WebSocket
   */
  private suscribirseAWebSocket(): void {
    
    // 1. Mensajes nuevos
    const sub1 = this.websocketService.mensajes$.subscribe(mensaje => {
      if (mensaje && mensaje.idChat === this.idChat) {
        console.log('📨 Mensaje nuevo vía WebSocket:', mensaje);
        
        // Agregar a la lista
        this.mensajes.push(mensaje);
        this.shouldScrollToBottom = true;

        // Marcar como recibido (si no es mío)
        if (!this.esMensajePropio(mensaje)) {
          this.websocketService.marcarComoRecibido(mensaje.idMensaje);
        }
      }
    });

    // 2. Indicador de escritura
    const sub2 = this.websocketService.typing$.subscribe(notificacion => {
      if (notificacion && notificacion.idChat === this.idChat) {
        const idUsuarioActual = this.authService.obtenerIdUsuarioActual();
        
        // Solo mostrar si NO soy yo
        if (notificacion.idUsuario !== idUsuarioActual) {
          this.usuarioEscribiendo = notificacion.nombreUsuario || 'Alguien';
          
          // Limpiar después de 3 segundos
          clearTimeout(this.typingTimeout);
          this.typingTimeout = setTimeout(() => {
            this.usuarioEscribiendo = null;
          }, 3000);
        }
      }
    });

    // 3. Estados de mensaje (✓✓)
    const sub3 = this.websocketService.estadosMensaje$.subscribe(notificacion => {
      if (notificacion && notificacion.idMensaje) {
        // Actualizar estado en la lista
        const mensaje = this.mensajes.find(m => m.idMensaje === notificacion.idMensaje);
        
        if (mensaje && notificacion.estado) {
          mensaje.estadoMensaje = notificacion.estado as any;
          console.log(`✓✓ Mensaje ${notificacion.idMensaje} → ${notificacion.estado}`);
        }
      }
    });

    this.wsSubscriptions.push(sub1, sub2, sub3);

    // Suscribirse a este chat específico
    this.websocketService.suscribirseAChat(this.idChat);

    // Marcar todos los mensajes como leídos al abrir el chat
    setTimeout(() => {
      this.websocketService.marcarChatComoLeido(this.idChat);
    }, 1000);
  }

  /**
   * Enviar evento "escribiendo"
   */
  onKeyPress(event: KeyboardEvent): void {
    // Enviar typing cada vez que escribe
    this.websocketService.enviarTyping(this.idChat);

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.enviarMensaje();
    }
  }

  ngOnDestroy(): void {
    // Limpiar suscripciones
    this.wsSubscriptions.forEach(sub => sub.unsubscribe());
    
    // Desuscribirse del chat
    this.websocketService.desuscribirseDeChat(this.idChat);
  }

}
