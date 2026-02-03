import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';

import { GrupoService } from '../../../core/services/grupo.service';
import { ContactoService } from '../../../core/services/contacto.service';
import { AuthService } from '../../../core/services/auth.service';
import { MiembroGrupo } from '../../../core/models/miembro-grupo.model';
import { Contacto } from '../../../core/models/contacto.model';

@Component({
  selector: 'app-grupo-miembros',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './grupo-miembros.component.html',
  styleUrls: ['./grupo-miembros.component.css']
})
export class GrupoMiembrosComponent implements OnInit {

  idGrupo!: number;
  miembros: MiembroGrupo[] = [];
  contactos: Contacto[] = [];
  contactosDisponibles: Contacto[] = []; // Contactos que NO están en el grupo
  
  idUsuarioActual: number | null = null;
  esAdmin = false;
  
  cargando = false;
  error: string | null = null;
  
  mostrarAgregarMiembro = false;

  constructor(
    private grupoService: GrupoService,
    private contactoService: ContactoService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Obtener ID del grupo desde la ruta
    this.idGrupo = Number(this.route.snapshot.paramMap.get('id'));
    
    // Obtener ID del usuario actual
    this.idUsuarioActual = this.authService.obtenerIdUsuarioActual();
    
    if (!this.idGrupo || !this.idUsuarioActual) {
      this.error = 'Error al cargar información del grupo';
      return;
    }

    this.cargarMiembros();
    this.cargarContactos();
  }

  
  // Cargar miembros del grupo
  
  cargarMiembros(): void {
    this.cargando = true;
    this.error = null;

    this.grupoService.listarMiembros(this.idGrupo).subscribe({
      next: (data) => {
        this.miembros = data;
        
        // Verificar si el usuario actual es admin
        const miembroActual = this.miembros.find(
          m => m.idUsuario === this.idUsuarioActual
        );
        this.esAdmin = miembroActual?.rol === 'admin';
        
        this.cargando = false;
        this.actualizarContactosDisponibles();
      },
      error: (err) => {
        console.error('Error al cargar miembros:', err);
        this.error = 'Error al cargar los miembros del grupo';
        this.cargando = false;
      }
    });
  }

  
  // Cargar contactos del usuario
  
  cargarContactos(): void {
    this.contactoService.listarContactos().subscribe({
      next: (data) => {
        this.contactos = data;
        this.actualizarContactosDisponibles();
      },
      error: (err) => {
        console.error('Error al cargar contactos:', err);
      }
    });
  }

  
  // Filtrar contactos que NO están en el grupo
  
  actualizarContactosDisponibles(): void {
    const idsMiembros = this.miembros.map(m => m.idUsuario);
    
    this.contactosDisponibles = this.contactos.filter(
      contacto => !idsMiembros.includes(contacto.idContactoUsuario)
    );
  }

  
  // Agregar miembro al grupo
  
  agregarMiembro(contacto: Contacto): void {
    if (!this.esAdmin) {
      alert('Solo los administradores pueden agregar miembros');
      return;
    }

    if (confirm(`¿Agregar a ${contacto.nombre} al grupo?`)) {
      this.grupoService.agregarMiembro(this.idGrupo, contacto.idContactoUsuario).subscribe({
        next: () => {
          console.log('Miembro agregado correctamente');
          this.cargarMiembros();
          this.mostrarAgregarMiembro = false;
        },
        error: (err) => {
          console.error('Error al agregar miembro:', err);
          alert(err.error?.message || 'Error al agregar miembro');
        }
      });
    }
  }

  
  // Eliminar miembro del grupo
  
  eliminarMiembro(miembro: MiembroGrupo): void {
    if (!this.esAdmin) {
      alert('Solo los administradores pueden eliminar miembros');
      return;
    }

    if (miembro.rol === 'admin') {
      alert('No puedes eliminar a un administrador');
      return;
    }

    if (confirm(`¿Eliminar a ${miembro.nombreUsuario} del grupo?`)) {
      this.grupoService.eliminarMiembro(this.idGrupo, miembro.idUsuario).subscribe({
        next: () => {
          console.log('Miembro eliminado correctamente');
          this.cargarMiembros();
        },
        error: (err) => {
          console.error('Error al eliminar miembro:', err);
          alert(err.error?.message || 'Error al eliminar miembro');
        }
      });
    }
  }

  
  // Alternar vista de agregar miembro
  
  toggleAgregarMiembro(): void {
    this.mostrarAgregarMiembro = !this.mostrarAgregarMiembro;
  }

  
  // Volver a la lista de grupos
  
  volver(): void {
    this.router.navigate(['/grupos']);
  }
}
