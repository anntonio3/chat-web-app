export interface AuthRequest {
  usuario: string;
  password: string;
}

export interface AuthResponse {
  token: string;
}

export interface RegisterRequest {
  nombre: string;
  usuario: string;
  password: string;
}
