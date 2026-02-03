import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, from, switchMap } from 'rxjs';

import { AuthRequest, AuthResponse, RegisterRequest } from '../models/auth.model';
import { Usuario } from '../models/usuario.model';
import { TokenService } from './token.service';
import { CryptoService } from './crypto.service';
import { ClaveService } from './clave.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly API_URL = 'http://localhost:8181/auth';
  
  private usuarioActual: Usuario | null = null;

  constructor(
    private http: HttpClient,
    private tokenService: TokenService,
    private cryptoService: CryptoService,
    private claveService: ClaveService
  ) {}

  
  //  REGISTRO CON GENERACIÓN DE CLAVES ECDH
  
  register(data: RegisterRequest): Observable<Usuario> {
    return from(this.registrarConClaves(data));
  }

  private async registrarConClaves(data: RegisterRequest): Promise<Usuario> {
    // 1. Generar par de claves ECDH
    const keyPair = await this.cryptoService.generarParECDH();
    
    // 2. Exportar clave pública
    const publicKeyBase64 = await this.cryptoService.exportarClavePublica(keyPair.publicKey);
    
    // 3. Cifrar clave privada con el password del usuario
    const encryptedPrivateKey = await this.cryptoService.cifrarClavePrivada(
      keyPair.privateKey,
      data.password
    );
    
    // 4. Guardar clave privada cifrada en localStorage
    this.cryptoService.guardarClavePrivadaLocal(encryptedPrivateKey);
    
    // 5. Registrar usuario en backend
    const usuario = await this.http.post<Usuario>(
      `${this.API_URL}/register`,
      data
    ).toPromise();
    
    // 6. Publicar clave pública en backend
    await this.claveService.publicarClavePublica({ 
      publicKey: publicKeyBase64 
    }).toPromise();
    
    console.log(' Usuario registrado con claves ECDH');
    
    return usuario!;
  }

  
  // LOGIN CON DESCIFRADO DE CLAVE PRIVADA
   
  login(data: AuthRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(
      `${this.API_URL}/login`,
      data
    ).pipe(
      tap(response => {
        console.log('Token recibido:', response.token);
        this.tokenService.guardarToken(response.token);
        
        // Cargar datos del usuario
        this.cargarUsuarioActual();
        
        // Descifrar y cargar clave privada en memoria
        this.cargarClavePrivada(data.password);
      })
    );
  }

  
  // Descifrar clave privada y cargarla en memoria
  
  private async cargarClavePrivada(password: string): Promise<void> {
    try {
      const encryptedData = this.cryptoService.obtenerClavePrivadaLocal();
      
      if (!encryptedData) {
        console.error(' No se encontró clave privada en localStorage');
        return;
      }

      // Descifrar clave privada usando el password
      const privateKey = await this.cryptoService.descifrarClavePrivada(
        encryptedData,
        password
      );

      // Guardar en memoria
      this.cryptoService.setPrivateKey(privateKey);
      
      console.log('Clave privada descifrada y cargada en memoria');
      
    } catch (error) {
      console.error(' Error al descifrar clave privada:', error);
      throw new Error('Password incorrecto o clave corrupta');
    }
  }

  
  // Obtener usuario actual desde el backend
  
  obtenerUsuarioActual(): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.API_URL}/me`);
  }

  
  // Cargar usuario actual y guardarlo en memoria
  
  cargarUsuarioActual(): void {
    this.obtenerUsuarioActual().subscribe({
      next: (usuario) => {
        console.log('Usuario actual:', usuario);
        this.usuarioActual = usuario;
      },
      error: (err) => {
        console.error('Error al cargar usuario:', err);
      }
    });
  }

  
  // Obtener ID del usuario actual desde memoria
  
  obtenerIdUsuarioActual(): number | null {
    return this.usuarioActual?.idUsuario ?? null;
  }

  
  // Obtener usuario completo desde memoria
  
  getUsuarioActual(): Usuario | null {
    return this.usuarioActual;
  }

  
  // LOGOUT - Limpiar claves de memoria
  
  logout(): Observable<any> {
    return this.http.post(`${this.API_URL}/logout`, {}).pipe(
      tap(() => {
        // Limpiar tokens y datos
        this.tokenService.eliminarToken();
        this.usuarioActual = null;
        
        // Limpiar claves de memoria (NO borrar de localStorage)
        this.cryptoService.limpiarClaves();
        
        console.log(' Sesión cerrada - Claves limpiadas de memoria');
      })
    );
  }

  
  // Verificar si está autenticado
  
  estaAutenticado(): boolean {
    return this.tokenService.tieneToken();
  }
}

