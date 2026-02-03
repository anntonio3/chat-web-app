export interface ClavePublica {
  idUsuario: number;
  publicKey: string;  // Base64
}

export interface PublicarClaveRequest {
  publicKey: string;  // Base64
}

export interface ClavePrivadaCifrada {
  encryptedPrivateKey: string;  // Clave privada ECDH cifrada con password
  salt: string;                  // Salt para PBKDF2
}