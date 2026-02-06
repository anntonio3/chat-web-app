import { Injectable } from '@angular/core';
import { CryptoService } from './crypto.service';
import { ClaveService } from './clave.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class MensajeCryptoService {

  // Cache de claves compartidas
  private clavesCompartidas = new Map<number, CryptoKey>();

  constructor(
    private cryptoService: CryptoService,
    private claveService: ClaveService
  ) {}

  
  /**
   * ✅ Cifrar mensaje para enviar
   */
  async cifrarMensaje(texto: string, idDestinatario: number): Promise<string> {
    console.log(`🔒 [CIFRAR] Cifrando mensaje para usuario ${idDestinatario}`);
    
    try {
      // Validar clave privada
      const miClavePrivada = this.cryptoService.getPrivateKey();
      
      if (!miClavePrivada) {
        throw new Error('Tu clave privada no está cargada. Reinicia sesión.');
      }

      // Obtener clave compartida
      const claveCompartida = await this.obtenerClaveCompartida(idDestinatario);
      
      // Cifrar texto
      const textoCifrado = await this.cryptoService.cifrarTexto(texto, claveCompartida);
      
      console.log(`✅ [CIFRAR] Mensaje cifrado correctamente`);
      console.log(`📋 [CIFRAR] Cifrado (primeros 50 chars): ${textoCifrado.substring(0, 50)}...`);
      
      return textoCifrado;
      
    } catch (error) {
      console.error('❌ [CIFRAR] Error:', error);
      throw error;
    }
  }

  
  /**
   * ✅ Descifrar mensaje recibido
   */
  async descifrarMensaje(textoCifrado: string, idEmisor: number): Promise<string> {
    console.log(`🔓 [DESCIFRAR] Descifrando mensaje del usuario ${idEmisor}`);
    console.log(`📋 [DESCIFRAR] Cifrado (primeros 50 chars): ${textoCifrado.substring(0, 50)}...`);
    
    try {
      // Validar clave privada
      const miClavePrivada = this.cryptoService.getPrivateKey();
      
      if (!miClavePrivada) {
        throw new Error('Tu clave privada no está cargada. Reinicia sesión.');
      }

      // Obtener clave compartida (DEBE ser la misma que usó para cifrar)
      const claveCompartida = await this.obtenerClaveCompartida(idEmisor);
      
      // Descifrar texto
      const textoDescifrado = await this.cryptoService.descifrarTexto(
        textoCifrado,
        claveCompartida
      );
      
      console.log(`✅ [DESCIFRAR] Mensaje descifrado correctamente: "${textoDescifrado}"`);
      
      return textoDescifrado;
      
    } catch (error) {
      console.error('❌ [DESCIFRAR] Error:', error);
      
      if (error instanceof Error && error.message.includes('clave privada')) {
        return '[Reinicia sesión para descifrar]';
      }
      
      return '[Error al descifrar mensaje]';
    }
  }

  
  /**
   * ✅ Obtener o generar clave compartida ECDH
   */
  private async obtenerClaveCompartida(idOtroUsuario: number): Promise<CryptoKey> {
    
    //const idUsuarioActual = this.authService.obtenerIdUsuarioActual();
    
    console.log(`🔑 [ECDH] Generando clave compartida:`);
    //console.log(`   - Usuario actual: ${idUsuarioActual}`);
    console.log(`   - Otro usuario: ${idOtroUsuario}`);
    
    // Verificar si ya tenemos la clave en cache
    if (this.clavesCompartidas.has(idOtroUsuario)) {
      console.log(`✅ [ECDH] Usando clave compartida desde CACHE`);
      return this.clavesCompartidas.get(idOtroUsuario)!;
    }

    // 1. Obtener MI clave privada
    const miClavePrivada = this.cryptoService.getPrivateKey();
    
    if (!miClavePrivada) {
      throw new Error('No se encontró clave privada en memoria.');
    }

    console.log(`✅ [ECDH] Mi clave privada: CARGADA`);

    // 2. Obtener clave pública del OTRO usuario
    console.log(`📡 [ECDH] Solicitando clave pública del usuario ${idOtroUsuario}...`);
    
    const clavePublicaDTO = await this.claveService
      .obtenerClavePublica(idOtroUsuario)
      .toPromise();

    if (!clavePublicaDTO) {
      throw new Error(`No se pudo obtener clave pública del usuario ${idOtroUsuario}`);
    }

    console.log(`✅ [ECDH] Clave pública obtenida (Base64): ${clavePublicaDTO.publicKey.substring(0, 50)}...`);

    // 3. Importar clave pública
    const suClavePublica = await this.cryptoService.importarClavePublica(
      clavePublicaDTO.publicKey
    );

    console.log(`✅ [ECDH] Clave pública importada correctamente`);

    // 4. Generar clave compartida
    console.log(`🔐 [ECDH] Calculando clave compartida AES...`);
    
    const claveCompartida = await this.cryptoService.generarClaveCompartida(
      miClavePrivada,
      suClavePublica
    );

    console.log(`✅ [ECDH] Clave compartida AES generada:`, claveCompartida);

    // 5. Guardar en cache
    this.clavesCompartidas.set(idOtroUsuario, claveCompartida);

    console.log(`💾 [ECDH] Clave compartida guardada en cache`);
    console.log(`📊 [ECDH] Cache actual:`, Array.from(this.clavesCompartidas.keys()));

    return claveCompartida;
  }

  
  /**
   * Limpiar cache
   */
  limpiarCache(): void {
    console.log('🗑️ [CACHE] Limpiando cache de claves compartidas');
    this.clavesCompartidas.clear();
  }
}
