import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css']
})
export class MainLayoutComponent implements OnInit {

  nombreUsuario: string = '';
  fotoUsuario: string | null = null;
  tabActivo: 'contactos' | 'chats' | 'grupos' = 'chats';
  rutaActual: string = '';

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarDatosUsuario();
    
    // Escuchar cambios de ruta
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.rutaActual = event.urlAfterRedirects || event.url;
      this.detectarTabActivo();
      console.log('📍 Ruta actual:', this.rutaActual);
    });

    // Detectar ruta inicial
    this.rutaActual = this.router.url;
    this.detectarTabActivo();
  }

  cargarDatosUsuario(): void {
    const usuario = this.authService.getUsuarioActual();
    if (usuario) {
      this.nombreUsuario = usuario.nombre || usuario.usuario;
      this.fotoUsuario = usuario.urlFoto || null;
    }
  }

  /**
   * ✅ Detectar qué tab debe estar activo
   */
  detectarTabActivo(): void {
    if (this.rutaActual.includes('/contactos')) {
      this.tabActivo = 'contactos';
    } else if (this.rutaActual.includes('/grupos')) {
      this.tabActivo = 'grupos';
    } else {
      this.tabActivo = 'chats';
    }
  }

  /**
   * ✅ Verificar si se debe mostrar el sidebar
   * (solo en rutas de lista: contactos, chats, grupos)
   */
  mostrarSidebar(): boolean {
    return this.rutaActual === '/contactos' ||
           this.rutaActual === '/chats' ||
           this.rutaActual === '/grupos';
  }

  /**
   * ✅ Cambiar tab
   */
  cambiarTab(tab: 'contactos' | 'chats' | 'grupos'): void {
    this.tabActivo = tab;
    this.router.navigate([`/${tab}`]);
  }

  irAPerfil(): void {
    this.router.navigate(['/perfil']);
  }

  cerrarSesion(): void {
    if (confirm('¿Seguro que deseas cerrar sesión?')) {
      this.authService.logout();
      this.router.navigate(['/login']);
    }
  }

  obtenerInicialesUsuario(): string {
    if (!this.nombreUsuario) return 'U';
    
    const palabras = this.nombreUsuario.split(' ');
    if (palabras.length >= 2) {
      return (palabras[0][0] + palabras[1][0]).toUpperCase();
    }
    return this.nombreUsuario.substring(0, 2).toUpperCase();
  }
}