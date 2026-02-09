export interface Usuario {
  idUsuario: number;
  nombre: string;
  usuario: string; // username
  estadoUsuario: 'ONLINE' | 'OFFLINE';
  urlFoto: string;
}

