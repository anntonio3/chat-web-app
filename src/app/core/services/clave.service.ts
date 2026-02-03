import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { ClavePublica, PublicarClaveRequest } from '../models/clave.model';

@Injectable({
  providedIn: 'root'
})
export class ClaveService {

  private readonly API_URL = 'http://localhost:8181/api/keys';

  constructor(private http: HttpClient) {}

  
  // 🔹 POST /api/keys/public - Publicar mi clave pública
  
  publicarClavePublica(request: PublicarClaveRequest): Observable<void> {
    return this.http.post<void>(`${this.API_URL}/public`, request);
  }

  
  // 🔹 GET /api/keys/{usuarioId} - Obtener clave pública de otro usuario
  
  obtenerClavePublica(usuarioId: number): Observable<ClavePublica> {
    return this.http.get<ClavePublica>(`${this.API_URL}/${usuarioId}`);
  }

  
  // 🔹 GET /api/keys/me - Obtener mi propia clave pública
  
  obtenerMiClavePublica(): Observable<ClavePublica> {
    return this.http.get<ClavePublica>(`${this.API_URL}/me`);
  }
}
