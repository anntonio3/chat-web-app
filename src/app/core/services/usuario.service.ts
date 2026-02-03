import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Usuario } from "../models/usuario.model";

@Injectable({
  providedIn: 'root'
})
export class UsuarioService {

  private apiUrl = 'http://localhost:8181/api/usuarios';

  constructor(private http: HttpClient) {}

  obtenerUsuarioActual() {
    return this.http.get<Usuario>(`${this.apiUrl}/me`);
  }
}

