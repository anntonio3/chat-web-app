import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { PerfilService } from '../../../core/services/perfil.service';
import { Perfil, ActualizarPerfilRequest } from '../../../core/models/perfil.model';

@Component({
  selector: 'app-perfil-edit',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './perfil-edit.component.html',
  styleUrls: ['./perfil-edit.component.css']
})
export class PerfilEditComponent implements OnInit {

  perfil: Perfil | null = null;
  
  // Formulario
  nombre = '';
  descripcion = '';
  telefono: number | null = null;
  urlFoto = '';

  cargando = false;
  guardando = false;
  error: string | null = null;

  constructor(
    private perfilService: PerfilService,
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
        
        // Llenar formulario con datos actuales
        this.nombre = data.nombre;
        this.descripcion = data.descripcion || '';
        this.telefono = data.telefono || null;
        this.urlFoto = data.urlFoto || '';
        
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al cargar perfil:', err);
        this.error = 'Error al cargar el perfil';
        this.cargando = false;
      }
    });
  }

  
  // Guardar cambios
  
  guardarCambios(): void {
    this.error = null;

    // Validaciones
    if (!this.nombre.trim()) {
      this.error = 'El nombre es obligatorio';
      return;
    }

    this.guardando = true;

    const request: ActualizarPerfilRequest = {
      nombre: this.nombre.trim(),
      descripcion: this.descripcion.trim() || '',
      telefono: this.telefono,
      urlFoto: this.urlFoto.trim() || null
    };

    this.perfilService.actualizarMiPerfil(request).subscribe({
      next: () => {
        console.log('Perfil actualizado correctamente');
        this.router.navigate(['/perfil']);
      },
      error: (err) => {
        console.error('Error al actualizar perfil:', err);
        this.error = err.error?.message || 'Error al actualizar el perfil';
        this.guardando = false;
      }
    });
  }

  
  // Cancelar
  
  cancelar(): void {
    this.router.navigate(['/perfil']);
  }
}
