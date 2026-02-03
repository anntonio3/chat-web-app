import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';

import { PerfilService } from '../../../core/services/perfil.service';
import { AuthService } from '../../../core/services/auth.service';
import { Perfil } from '../../../core/models/perfil.model';

@Component({
  selector: 'app-perfil-view',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './perfil-view.component.html',
  styleUrls: ['./perfil-view.component.css']
})
export class PerfilViewComponent implements OnInit {

  perfil: Perfil | null = null;
  cargando = false;
  error: string | null = null;

  constructor(
    private perfilService: PerfilService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarPerfil();
  }

  cargarPerfil(): void {
    this.cargando = true;
    this.error = null;

    this.perfilService.obtenerMiPerfil().subscribe({
      next: (data) => {
        this.perfil = data;
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al cargar perfil:', err);
        this.error = 'Error al cargar el perfil';
        this.cargando = false;
      }
    });
  }

  
  // Ir a editar perfil
  
  editarPerfil(): void {
    this.router.navigate(['/perfil/editar']);
  }

  
  // Cerrar sesión
  
  cerrarSesion(): void {
    if (confirm('¿Estás seguro de que quieres cerrar sesión?')) {
      this.authService.logout().subscribe({
        next: () => {
          this.router.navigate(['/login']);
        },
        error: () => {
          this.router.navigate(['/login']);
        }
      });
    }
  }

  
  // Volver a chats
  
  volver(): void {
    this.router.navigate(['/chats']);
  }
}
