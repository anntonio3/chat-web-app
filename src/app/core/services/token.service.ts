import { Injectable } from '@angular/core';

const TOKEN_KEY = 'auth_token';

@Injectable({
  providedIn: 'root'
})
export class TokenService {

  guardarToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  }

  obtenerToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  eliminarToken(): void {
    localStorage.removeItem(TOKEN_KEY);
  }

  tieneToken(): boolean {
    return !!this.obtenerToken();
  }

  tokenExpirado(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const expiracion = payload.exp * 1000; // Convertir a milisegundos
      return Date.now() > expiracion;
    } catch (error) {
      return true;
    }
  }

}

