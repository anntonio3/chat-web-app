import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { Perfil, ActualizarPerfilRequest } from '../models/perfil.model';

@Injectable({
  providedIn: 'root'
})
export class PerfilService {

  private readonly API_URL = 'http://localhost:8181/api/perfil';

  constructor(private http: HttpClient) {}

  
  // GET /api/perfil/me - Obtener mi perfil
  
  obtenerMiPerfil(): Observable<Perfil> {
    return this.http.get<Perfil>(`${this.API_URL}/me`);
  }

  
  // PUT /api/perfil/me - Actualizar mi perfil
  
  actualizarMiPerfil(request: ActualizarPerfilRequest): Observable<Perfil> {
    return this.http.put<Perfil>(`${this.API_URL}/me`, request);
  }

  
  // GET /api/perfil/usuario/{idUsuario} - Ver perfil de otro usuario
  
  obtenerPerfilDeUsuario(idUsuario: number): Observable<Perfil> {
    return this.http.get<Perfil>(`${this.API_URL}/usuario/${idUsuario}`);
  }
}
