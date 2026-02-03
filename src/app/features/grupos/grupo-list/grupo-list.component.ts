import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

import { GrupoService } from '../../../core/services/grupo.service';
import { Grupo } from '../../../core/models/grupo.model';

@Component({
  selector: 'app-grupo-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './grupo-list.component.html',
  styleUrls: ['./grupo-list.component.css']
})
export class GrupoListComponent implements OnInit {

  grupos: Grupo[] = [];
  cargando = false;
  error: string | null = null;

  constructor(
    private grupoService: GrupoService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarGrupos();
  }

  cargarGrupos(): void {
    this.cargando = true;
    this.error = null;

    this.grupoService.listarMisGrupos().subscribe({
      next: (data) => {
        this.grupos = data;
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al cargar grupos:', err);
        this.error = 'Error al cargar los grupos';
        this.cargando = false;
      }
    });
  }

  
  // Abrir chat del grupo
  
  abrirChat(grupo: Grupo): void {
    this.router.navigate(['/chat', grupo.idChat]);
  }

  
  // Ir a crear grupo
  
  crearGrupo(): void {
    this.router.navigate(['/grupos/crear']);
  }

  
  // Ir a gestionar miembros
  
  gestionarMiembros(grupo: Grupo, event: Event): void {
    event.stopPropagation(); // Evitar que abra el chat
    this.router.navigate(['/grupos', grupo.idGrupo, 'miembros']);
  }
}
