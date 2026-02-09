import { Archivo } from './archivo.model';

export interface Mensaje {
  idMensaje: number;
  idChat: number;
  
  // Emisor
  idEmisor: number;
  nombreEmisor: string;
  urlFotoEmisor: string | null;

  // NUEVO: Destinatario
  idDestinatario?: number | null;
  
  // Contenido
  contenido: string;  //  Contenido CIFRADO (Base64)
  contenidoDescifrado?: string; // Contenido descifrado (solo en frontend)
  tipoMensaje: 'texto' | 'archivo';
  cifrado: boolean;
  
  // Archivo (si aplica)
  archivo?: Archivo;

  // NUEVO: Metadata de archivo
  metadata?: string;
  
  // Metadata
  fechaEnvio: string; // ISO string
  fechaEntrega?: string;
  fechaLectura?: string;
  estadoMensaje: 'ENVIADO' | 'RECIBIDO' | 'LEIDO';
}

// DTO para enviar mensaje
export interface EnviarMensajeRequest {
  idChat: number | null;
  contenido: string;  // ✅ Ya viene cifrado desde el frontend
  tipoContenido: 'texto' | 'imagen' | 'archivo';

  // NUEVO: ID del destinatario (para cifrado)
  idDestinatario?: number | null;

  urlArchivo?: string | null;
  nombreArchivo?: string | null;

  // NUEVO: Metadata
  metadata?: string;
}



