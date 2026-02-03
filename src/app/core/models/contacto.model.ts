export interface Contacto {
  idContacto: number;
  idContactoUsuario: number;
  idChatPrivado: number | null;

  nombre: string;
  urlFoto: string | null;
  estadoUsuario: string;
}


