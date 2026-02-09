import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { TokenService } from './core/services/token.service';
import { WebsocketService } from './core/services/websocket.services';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit, OnDestroy {

  private authStatusSubscription?: Subscription;

  constructor(
    private authService: AuthService,
    private tokenService: TokenService,
    private websocketService: WebsocketService
  ) {}

  ngOnInit(): void {
    console.log('🚀 Aplicación inicializada');

    // 1️⃣ Si hay token, cargar usuario actual
    if (this.tokenService.tieneToken()) {
      console.log('🔑 Token encontrado, cargando usuario...');
      this.authService.cargarUsuarioActual();
    }

    // 2️⃣ Conectar WebSocket si está autenticado (con delay)
    if (this.authService.estaAutenticado()) {
      console.log('✅ Usuario autenticado, conectando WebSocket...');
      
      // ✅ CAMBIO: Agregar pequeño delay para asegurar que todo esté inicializado
      setTimeout(() => {
        this.websocketService.conectar();
      }, 1000); // 1 segundo de delay
    } else {
      console.log('⚠️ Usuario no autenticado, WebSocket no iniciado');
    }

    // 3️⃣ Escuchar cambios de autenticación
    this.authStatusSubscription = this.authService.authStatus$.subscribe(autenticado => {
      console.log('🔄 Cambio en estado de autenticación:', autenticado);
      
      if (autenticado) {
        // Usuario se acaba de autenticar
        console.log('✅ Autenticación exitosa, conectando WebSocket...');
        
        setTimeout(() => {
          this.websocketService.conectar();
        }, 1000);
        
      } else {
        // Usuario cerró sesión
        console.log('❌ Usuario desautenticado, cerrando WebSocket...');
        this.websocketService.desconectar();
      }
    });

    // 4️⃣ Escuchar estado de conexión WebSocket (opcional, para debugging)
    this.websocketService.conexion$.subscribe(conectado => {
      if (conectado) {
        console.log('✅ WebSocket conectado correctamente');
      } else {
        console.log('❌ WebSocket desconectado');
      }
    });
  }

  ngOnDestroy(): void {
    console.log('🛑 Aplicación destruyéndose, cerrando WebSocket...');
    
    // Limpiar suscripción
    if (this.authStatusSubscription) {
      this.authStatusSubscription.unsubscribe();
    }
    
    // Desconectar WebSocket
    this.websocketService.desconectar();
  }
}
