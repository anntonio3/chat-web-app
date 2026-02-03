import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { Grupo, CrearGrupoRequest } from '../models/grupo.model';
import { MiembroGrupo } from '../models/miembro-grupo.model';

@Injectable({
  providedIn: 'root'
})
export class GrupoService {

  private readonly API_URL = 'http://localhost:8181/api/grupos';

  constructor(private http: HttpClient) {}

  
  // 🔹 GET /api/grupos - Listar grupos del usuario autenticado
  
  listarMisGrupos(): Observable<Grupo[]> {
    return this.http.get<Grupo[]>(this.API_URL);
  }

  
  // 🔹 POST /api/grupos - Crear grupo
  
  crearGrupo(request: CrearGrupoRequest): Observable<Grupo> {
    return this.http.post<Grupo>(this.API_URL, request);
  }

  
  // 🔹 GET /api/grupos/{idGrupo}/miembros - Listar miembros (si tienes endpoint)
  
  listarMiembros(idGrupo: number): Observable<MiembroGrupo[]> {
    return this.http.get<MiembroGrupo[]>(
      `${this.API_URL}/${idGrupo}/miembros`
    );
  }

  
  // 🔹 POST /api/grupos/{idGrupo}/miembros/{idUsuario} - Agregar miembro
  
  agregarMiembro(idGrupo: number, idUsuario: number): Observable<void> {
    return this.http.post<void>(
      `${this.API_URL}/${idGrupo}/miembros/${idUsuario}`,
      {}
    );
  }

  
  // 🔹 DELETE /api/grupos/{idGrupo}/miembros/{idUsuario} - Eliminar miembro
  
  eliminarMiembro(idGrupo: number, idUsuario: number): Observable<void> {
    return this.http.delete<void>(
      `${this.API_URL}/${idGrupo}/miembros/${idUsuario}`
    );
  }

  
  // 🔹 GET /api/grupos/{idGrupo}/miembros/{idUsuario} - Verificar si es miembro
  
  esMiembro(idGrupo: number, idUsuario: number): Observable<boolean> {
    return this.http.get<boolean>(
      `${this.API_URL}/${idGrupo}/miembros/${idUsuario}`
    );
  }
}