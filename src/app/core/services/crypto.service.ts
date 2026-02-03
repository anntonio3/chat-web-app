import { Injectable } from '@angular/core';
import { ClavePrivadaCifrada } from '../models/clave.model';

const STORAGE_KEY_PRIVATE = 'encrypted_private_key';

@Injectable({
  providedIn: 'root'
})
export class CryptoService {

  private privateKey: CryptoKey | null = null;
  private publicKey: CryptoKey | null = null;

  constructor() {}

  // ========== ECDH - GENERAR PAR DE CLAVES ==========

  /**
   * Genera un nuevo par de claves ECDH (P-256)
   */
  async generarParECDH(): Promise<CryptoKeyPair> {
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: 'ECDH',
        namedCurve: 'P-256'
      },
      true,  // extractable
      ['deriveKey']
    );

    this.privateKey = keyPair.privateKey;
    this.publicKey = keyPair.publicKey;

    return keyPair;
  }

  // ========== EXPORTAR/IMPORTAR CLAVES ==========

  /**
   * Exporta clave pública a Base64
   */
  async exportarClavePublica(publicKey: CryptoKey): Promise<string> {
    const exported = await window.crypto.subtle.exportKey('spki', publicKey);
    return this.arrayBufferToBase64(exported);
  }

  /**
   * Importa clave pública desde Base64
   */
  async importarClavePublica(base64Key: string): Promise<CryptoKey> {
    const buffer = this.base64ToArrayBuffer(base64Key);
    
    return await window.crypto.subtle.importKey(
      'spki',
      buffer,
      {
        name: 'ECDH',
        namedCurve: 'P-256'
      },
      true,
      []
    );
  }

  /**
   * Exporta clave privada a ArrayBuffer
   */
  async exportarClavePrivada(privateKey: CryptoKey): Promise<ArrayBuffer> {
    return await window.crypto.subtle.exportKey('pkcs8', privateKey);
  }

  /**
   * Importa clave privada desde ArrayBuffer
   */
  async importarClavePrivada(buffer: ArrayBuffer): Promise<CryptoKey> {
    return await window.crypto.subtle.importKey(
      'pkcs8',
      buffer,
      {
        name: 'ECDH',
        namedCurve: 'P-256'
      },
      true,
      ['deriveKey']
    );
  }

  // ========== CIFRAR/DESCIFRAR CLAVE PRIVADA CON PASSWORD ==========

  /**
 * Deriva clave AES desde password usando PBKDF2
 */
  private async derivarClaveDesdePassword(
    password: string,
    salt: Uint8Array
  ): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const passwordBuffer = encoder.encode(password);

    // Importar password como CryptoKey
    const passwordKey = await window.crypto.subtle.importKey(
      'raw',
      passwordBuffer,
      'PBKDF2',
      false,
      ['deriveKey']
    );

  // CORRECCIÓN: Cast explícito a ArrayBuffer
  const saltBuffer = salt.buffer as ArrayBuffer;

  // Derivar clave AES
  return await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,  // Ahora usa el buffer casteado
      iterations: 100000,
      hash: 'SHA-256'
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

  /**
   * Cifra clave privada ECDH con password del usuario
   */
  async cifrarClavePrivada(
    privateKey: CryptoKey,
    password: string
  ): Promise<ClavePrivadaCifrada> {
    // Generar salt aleatorio
    const salt = window.crypto.getRandomValues(new Uint8Array(16));

    // Derivar clave AES desde password
    const aesKey = await this.derivarClaveDesdePassword(password, salt);

    // Exportar clave privada
    const privateKeyBuffer = await this.exportarClavePrivada(privateKey);

    // Generar IV
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    // Cifrar clave privada
    const encrypted = await window.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      aesKey,
      privateKeyBuffer
    );

    // Concatenar IV + encrypted
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv, 0);
    result.set(new Uint8Array(encrypted), iv.length);

    return {
      encryptedPrivateKey: this.arrayBufferToBase64(result.buffer),
      salt: this.arrayBufferToBase64(salt.buffer)
    };
  }

  /**
   * Descifra clave privada ECDH usando password del usuario
   */
  async descifrarClavePrivada(
    dataCifrada: ClavePrivadaCifrada,
    password: string
  ): Promise<CryptoKey> {
    // Decodificar salt
    const salt = new Uint8Array(
      this.base64ToArrayBuffer(dataCifrada.salt)
    );

    // Derivar clave AES desde password
    const aesKey = await this.derivarClaveDesdePassword(password, salt);

    // Decodificar datos cifrados
    const encryptedData = new Uint8Array(
      this.base64ToArrayBuffer(dataCifrada.encryptedPrivateKey)
    );

    // Extraer IV (primeros 12 bytes)
    const iv = encryptedData.slice(0, 12);
    const ciphertext = encryptedData.slice(12);

    // Descifrar
    const decrypted = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      aesKey,
      ciphertext
    );

    // Importar clave privada
    return await this.importarClavePrivada(decrypted);
  }

  // ========== ECDH - GENERAR CLAVE COMPARTIDA ==========

  /**
   * Genera clave compartida AES usando ECDH
   * (mi clave privada + su clave pública)
   */
  async generarClaveCompartida(
    miClavePrivada: CryptoKey,
    suClavePublica: CryptoKey
  ): Promise<CryptoKey> {
    return await window.crypto.subtle.deriveKey(
      {
        name: 'ECDH',
        public: suClavePublica
      },
      miClavePrivada,
      {
        name: 'AES-GCM',
        length: 256
      },
      false,
      ['encrypt', 'decrypt']
    );
  }

  // ========== AES-GCM - CIFRAR/DESCIFRAR MENSAJES ==========

  /**
   * Cifra texto usando AES-GCM
   */
  async cifrarTexto(texto: string, claveAES: CryptoKey): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(texto);

    // Generar IV aleatorio
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    // Cifrar
    const encrypted = await window.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      claveAES,
      data
    );

    // Concatenar IV + ciphertext
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv, 0);
    result.set(new Uint8Array(encrypted), iv.length);

    return this.arrayBufferToBase64(result.buffer);
  }

  /**
   * Descifra texto usando AES-GCM
   */
  async descifrarTexto(textoCifrado: string, claveAES: CryptoKey): Promise<string> {
    const data = new Uint8Array(this.base64ToArrayBuffer(textoCifrado));

    // Extraer IV (primeros 12 bytes)
    const iv = data.slice(0, 12);
    const ciphertext = data.slice(12);

    // Descifrar
    const decrypted = await window.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      claveAES,
      ciphertext
    );

    const decoder = new TextDecoder();
    return decoder.decode(decrypted);
  }

  // ========== ALMACENAMIENTO LOCAL ==========

  /**
   * Guarda clave privada cifrada en localStorage
   */
  guardarClavePrivadaLocal(data: ClavePrivadaCifrada): void {
    localStorage.setItem(STORAGE_KEY_PRIVATE, JSON.stringify(data));
  }

  /**
   * Obtiene clave privada cifrada desde localStorage
   */
  obtenerClavePrivadaLocal(): ClavePrivadaCifrada | null {
    const data = localStorage.getItem(STORAGE_KEY_PRIVATE);
    return data ? JSON.parse(data) : null;
  }

  /**
   * Elimina clave privada de localStorage (logout)
   */
  eliminarClavePrivadaLocal(): void {
    localStorage.removeItem(STORAGE_KEY_PRIVATE);
  }

  // ========== GESTIÓN DE CLAVES EN MEMORIA ==========

  setPrivateKey(key: CryptoKey): void {
    this.privateKey = key;
  }

  getPrivateKey(): CryptoKey | null {
    return this.privateKey;
  }

  setPublicKey(key: CryptoKey): void {
    this.publicKey = key;
  }

  getPublicKey(): CryptoKey | null {
    return this.publicKey;
  }

  limpiarClaves(): void {
    this.privateKey = null;
    this.publicKey = null;
  }

  // ========== UTILIDADES ==========

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}
