import { Injectable } from '@angular/core';
import { CryptoService } from './crypto.service';
import { ClaveService } from './clave.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class MensajeCryptoService {

  // Cache de claves compartidas (para no regenerarlas constantemente)
  private clavesCompartidas = new Map<number, CryptoKey>();

  constructor(
    private cryptoService: CryptoService,
    private claveService: ClaveService,
    private authService: AuthService
  ) {}

  
  // Cifrar mensaje para enviar
  
  async cifrarMensaje(texto: string, idDestinatario: number): Promise<string> {
    try {
      // 1. Obtener clave compartida
      const claveCompartida = await this.obtenerClaveCompartida(idDestinatario);
      
      // 2. Cifrar texto
      const textoCifrado = await this.cryptoService.cifrarTexto(texto, claveCompartida);
      
      return textoCifrado;
      
    } catch (error) {
      console.error(' Error al cifrar mensaje:', error);
      throw error;
    }
  }

  
  // Descifrar mensaje recibido
  
  async descifrarMensaje(textoCifrado: string, idEmisor: number): Promise<string> {
    try {
      // 1. Obtener clave compartida
      const claveCompartida = await this.obtenerClaveCompartida(idEmisor);
      
      // 2. Descifrar texto
      const textoDescifrado = await this.cryptoService.descifrarTexto(
        textoCifrado,
        claveCompartida
      );
      
      return textoDescifrado;
      
    } catch (error) {
      console.error('Error al descifrar mensaje:', error);
      return '[Error al descifrar mensaje]';
    }
  }

  
  // Obtener o generar clave compartida ECDH
  
  private async obtenerClaveCompartida(idOtroUsuario: number): Promise<CryptoKey> {
    
    // Verificar si ya tenemos la clave en cache
    if (this.clavesCompartidas.has(idOtroUsuario)) {
      return this.clavesCompartidas.get(idOtroUsuario)!;
    }

    // 1. Obtener mi clave privada de memoria
    const miClavePrivada = this.cryptoService.getPrivateKey();
    
    if (!miClavePrivada) {
      throw new Error('No se encontró clave privada en memoria. ¿Iniciaste sesión?');
    }

    // 2. Obtener clave pública del otro usuario desde backend
    const clavePublicaDTO = await this.claveService
      .obtenerClavePublica(idOtroUsuario)
      .toPromise();

    if (!clavePublicaDTO) {
      throw new Error('No se pudo obtener la clave pública del usuario');
    }

    // 3. Importar clave pública
    const suClavePublica = await this.cryptoService.importarClavePublica(
      clavePublicaDTO.publicKey
    );

    // 4. Generar clave compartida ECDH
    const claveCompartida = await this.cryptoService.generarClaveCompartida(
      miClavePrivada,
      suClavePublica
    );

    // 5. Guardar en cache
    this.clavesCompartidas.set(idOtroUsuario, claveCompartida);

    console.log(` Clave compartida generada con usuario ${idOtroUsuario}`);

    return claveCompartida;
  }

  
  // Limpiar cache de claves compartidas (logout)
  
  limpiarCache(): void {
    this.clavesCompartidas.clear();
  }
}