export interface MiembroGrupo {
  idMiembro: number;
  idUsuario: number;
  nombreUsuario: string;
  rol: 'admin' | 'miembro';
  estadoUsuario?: 'ONLINE' | 'OFFLINE';
}