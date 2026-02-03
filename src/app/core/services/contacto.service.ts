import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Contacto } from '../models/contacto.model';

@Injectable({
  providedIn: 'root'
})
export class ContactoService {

  private apiUrl = 'http://localhost:8181/api/contactos';

  constructor(private http: HttpClient) {}

  // 🔹 GET /api/contactos/usuario/me
  listarContactos() {
    return this.http.get<Contacto[]>(
      `${this.apiUrl}/me`
    );
  }

  // 🔹 POST /api/contactos
  agregarContacto(payload: {
    idContactoUsuario: number;
    nombre: string;
  }) {
    return this.http.post<Contacto>(
      this.apiUrl,
      {
        idContactoUsuario: payload.idContactoUsuario,
        nombre: payload.nombre
      }
    );
  }
}
