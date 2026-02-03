export interface Perfil {
  idPerfil: number;
  idUsuario: number;
  nombre: string;
  urlFoto?: string | null;
  descripcion?: string | null;
  telefono?: number | null;
}

export interface ActualizarPerfilRequest {
  nombre?: string;
  descripcion?: string;
  telefono?: number | null;
  urlFoto?: string | null;
}