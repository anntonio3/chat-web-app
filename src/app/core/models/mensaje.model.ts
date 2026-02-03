import { Archivo } from './archivo.model';

export interface Mensaje {
  idMensaje: number;
  idChat: number;
  
  // Emisor
  idEmisor: number;
  nombreEmisor: string;
  urlFotoEmisor: string | null;
  
  // Contenido
  contenido: string;  //  Contenido CIFRADO (Base64)
  contenidoDescifrado?: string; // Contenido descifrado (solo en frontend)
  tipoMensaje: 'texto' | 'archivo';
  cifrado: boolean;
  
  // Archivo (si aplica)
  archivo?: Archivo;
  
  // Metadata
  fechaEnvio: string; // ISO string
  fechaEntrega?: string;
  fechaLectura?: string;
  estadoMensaje: 'ENVIADO' | 'RECIBIDO' | 'LEIDO';
}

// DTO para enviar mensaje
export interface EnviarMensajeRequest {
  idChat: number;
  contenido: string;  // ✅ Ya viene cifrado desde el frontend
  tipoContenido: 'texto' | 'imagen' | 'archivo';
  urlArchivo?: string | null;
  nombreArchivo?: string | null;
}



