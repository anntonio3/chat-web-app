export interface Chat {
  idChat: number;
  tipoChat: 'privado' | 'grupo';
  nombreChat: string;
  urlFoto: string | null;
  
  // Info del último mensaje
  ultimoMensaje?: string;
  fechaUltimoMensaje?: string; // ISO string
  mensajesNoLeidos?: number;
  
  // Solo para chats privados
  idContactoUsuario?: number;
  estadoContacto?: 'ONLINE' | 'OFFLINE';
  
  // Solo para grupos
  cantidadMiembros?: number;

  // NUEVO: ID del destinatario (para chats privados)
  idDestinatario?: number;
  
  // NUEVO: ID del grupo (para chats grupales)
  idGrupo?: number;
}