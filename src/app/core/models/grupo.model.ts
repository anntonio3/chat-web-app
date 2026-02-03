export interface Grupo {
  idGrupo: number;
  nombre: string;
  urlFotoGrupo?: string | null;
  descripcion?: string | null;
  idChat: number;
  cantidadMiembros: number;
  nombreCreador?: string;
}

export interface CrearGrupoRequest {
  nombreGrupo: string;
  descripcion?: string;
  idsUsuarios: number[];  // IDs de contactos a agregar (sin incluir al creador)
}