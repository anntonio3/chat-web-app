export interface Archivo {
  idArchivo?: number;
  nombreArchivo: string;
  tipoArchivo: string; // MIME type
  rutaArchivo: string;
  rutaArchivoDescifrado?: string; // NUEVO: URL temporal descifrado
  size: number;
}
