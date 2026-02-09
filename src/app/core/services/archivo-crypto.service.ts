import { Injectable } from '@angular/core';
import { CryptoService } from './crypto.service';
import { ClaveService } from './clave.service';

@Injectable({
  providedIn: 'root'
})
export class ArchivoCryptoService {

  // Cache de claves compartidas (compartido con mensaje-crypto.service)
  private clavesCompartidas = new Map<number, CryptoKey>();

  constructor(
    private cryptoService: CryptoService,
    private claveService: ClaveService
  ) {}


  /**
   *  CIFRAR Y DESCIFRAR NUEVO 07/02 5:00 PM
   *  Cifrar archivo para enviar (MODIFICADO)
   */
  async cifrarArchivo(archivo: File, idDestinatario: number): Promise<Blob> {
    console.log(`🔒 [ARCHIVO] Cifrando archivo BINARIO: ${archivo.name}`);

    try {
      const claveCompartida = await this.obtenerClaveCompartida(idDestinatario);
      const contenidoArchivo = await this.leerArchivoComoArrayBuffer(archivo);

      // USA EL NUEVO MÉTODO RAW (Sin Base64)
      const bufferCifrado = await this.cryptoService.cifrarDatosRaw(
        contenidoArchivo, 
        claveCompartida
      );

      // Retornar como Blob
      return new Blob([bufferCifrado], { type: 'application/octet-stream' });

    } catch (error) {
      console.error('❌ [ARCHIVO] Error al cifrar:', error);
      throw error;
    }
  }

  /**
   * ✅ Descifrar archivo recibido (MODIFICADO)
   */
  async descifrarArchivo(
    archivoBlob: Blob,
    idEmisor: number,
    tipoOriginal: string
  ): Promise<Blob> {
    
    try {
      const claveCompartida = await this.obtenerClaveCompartida(idEmisor);
      
      // Convertir Blob a ArrayBuffer
      const arrayBuffer = await archivoBlob.arrayBuffer();

      // USA EL NUEVO MÉTODO RAW
      const bufferDescifrado = await this.cryptoService.descifrarDatosRaw(
        arrayBuffer,
        claveCompartida
      );

      // Crear Blob con el tipo original (image/png, pdf, etc)
      return new Blob([bufferDescifrado], { type: tipoOriginal });

    } catch (error) {
      console.error('❌ [ARCHIVO] Error al descifrar:', error);
      throw error;
    }
  }

  /**
   * Obtener clave compartida ECDH (igual que mensajes)
   */
  private async obtenerClaveCompartida(idOtroUsuario: number): Promise<CryptoKey> {
    
    // Verificar cache
    if (this.clavesCompartidas.has(idOtroUsuario)) {
      return this.clavesCompartidas.get(idOtroUsuario)!;
    }

    // Obtener mi clave privada
    const miClavePrivada = this.cryptoService.getPrivateKey();
    
    if (!miClavePrivada) {
      throw new Error('Clave privada no cargada');
    }

    // Obtener clave pública del otro usuario
    const clavePublicaDTO = await this.claveService
      .obtenerClavePublica(idOtroUsuario)
      .toPromise();

    if (!clavePublicaDTO) {
      throw new Error(`No se pudo obtener clave pública del usuario ${idOtroUsuario}`);
    }

    // Importar clave pública
    const suClavePublica = await this.cryptoService.importarClavePublica(
      clavePublicaDTO.publicKey
    );

    // Generar clave compartida
    const claveCompartida = await this.cryptoService.generarClaveCompartida(
      miClavePrivada,
      suClavePublica
    );

    // Guardar en cache
    this.clavesCompartidas.set(idOtroUsuario, claveCompartida);

    return claveCompartida;
  }

  /**
   * Leer archivo como ArrayBuffer
   */
  private leerArchivoComoArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('Error al leer archivo'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Convertir ArrayBuffer a Base64
   */
  private arrayBufferABase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Convertir Base64 a ArrayBuffer
   */
  private base64AArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Limpiar cache
   */
  limpiarCache(): void {
    this.clavesCompartidas.clear();
  }
}