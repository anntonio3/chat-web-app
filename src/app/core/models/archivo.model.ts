export interface Archivo {
  idArchivo?: number;
  nombreArchivo: string;
  tipoArchivo: string; // MIME type
  rutaArchivo: string;
  size: number;
}
