import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { GrupoService } from '../../../core/services/grupo.service';
import { ContactoService } from '../../../core/services/contacto.service';
import { CrearGrupoRequest } from '../../../core/models/grupo.model';
import { Contacto } from '../../../core/models/contacto.model';

@Component({
  selector: 'app-grupo-crear',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './grupo-crear.component.html',
  styleUrls: ['./grupo-crear.component.css']
})
export class GrupoCrearComponent implements OnInit {

  nombreGrupo = '';
  descripcion = '';
  
  contactos: Contacto[] = [];
  contactosSeleccionados: number[] = [];
  
  cargando = false;
  error: string | null = null;

  constructor(
    private grupoService: GrupoService,
    private contactoService: ContactoService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarContactos();
  }

  cargarContactos(): void {
    this.contactoService.listarContactos().subscribe({
      next: (data) => {
        this.contactos = data;
      },
      error: (err) => {
        console.error('Error al cargar contactos:', err);
        this.error = 'Error al cargar contactos';
      }
    });
  }

  
  // Alternar selección de contacto
  
  toggleContacto(idContactoUsuario: number): void {
    const index = this.contactosSeleccionados.indexOf(idContactoUsuario);
    
    if (index > -1) {
      this.contactosSeleccionados.splice(index, 1);
    } else {
      this.contactosSeleccionados.push(idContactoUsuario);
    }
  }

  
  // Verificar si un contacto está seleccionado
  
  estaSeleccionado(idContactoUsuario: number): boolean {
    return this.contactosSeleccionados.includes(idContactoUsuario);
  }

  
  // Crear grupo
  
  crearGrupo(): void {
    this.error = null;

    // Validaciones
    if (!this.nombreGrupo.trim()) {
      this.error = 'El nombre del grupo es obligatorio';
      return;
    }

    if (this.contactosSeleccionados.length === 0) {
      this.error = 'Debes seleccionar al menos un contacto';
      return;
    }

    this.cargando = true;

    const request: CrearGrupoRequest = {
      nombreGrupo: this.nombreGrupo.trim(),
      descripcion: this.descripcion.trim() || undefined,
      idsUsuarios: this.contactosSeleccionados
    };

    this.grupoService.crearGrupo(request).subscribe({
      next: () => {
        console.log('Grupo creado exitosamente');
        this.router.navigate(['/grupos']);
      },
      error: (err) => {
        console.error('Error al crear grupo:', err);
        this.error = err.error?.message || 'Error al crear el grupo';
        this.cargando = false;
      }
    });
  }

  
  // Cancelar
  
  cancelar(): void {
    this.router.navigate(['/grupos']);
  }
}
