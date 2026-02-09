import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, from, switchMap, BehaviorSubject } from 'rxjs';

import { AuthRequest, AuthResponse, RegisterRequest } from '../models/auth.model';
import { Usuario } from '../models/usuario.model';
import { TokenService } from './token.service';
import { CryptoService } from './crypto.service';
import { ClaveService } from './clave.service';
import { MensajeCryptoService } from './mensaje-crypto.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly API_URL = 'http://localhost:8181/auth';
  
  private usuarioActual: Usuario | null = null;

  // CAMBIO: Inicializar con función en lugar de llamar método directamente
  private authStatusSubject = new BehaviorSubject<boolean>(false);
  public authStatus$ = this.authStatusSubject.asObservable();

  constructor(
    private http: HttpClient,
    private tokenService: TokenService,
    private cryptoService: CryptoService,
    private claveService: ClaveService,
    private mensajeCrypto: MensajeCryptoService
  ) {
    // Inicializar estado después del constructor
    this.authStatusSubject.next(this.estaAutenticado());
  }

  
  // REGISTRO CON GENERACIÓN DE CLAVES ECDH
  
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
    this.cryptoService.guardarClavePrivadaLocal(encryptedPrivateKey, data.usuario);
    
    // 5. Registrar usuario en backend
    const usuario = await this.http.post<Usuario>(
      `${this.API_URL}/register`,
      data
    ).toPromise();
    
    // 6. Publicar clave pública en backend
    await this.claveService.publicarClavePublica({ 
      publicKey: publicKeyBase64 
    }).toPromise();
    
    console.log('✅ Usuario registrado con claves ECDH');
    
    return usuario!;
  }

  
  // LOGIN CON DESCIFRADO DE CLAVE PRIVADA
   
  login(data: AuthRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(
      `${this.API_URL}/login`,
      data
    ).pipe(
      switchMap(async (response) => {
        console.log('Token recibido:', response.token);
        this.tokenService.guardarToken(response.token);
        
        // ✅ LIMPIAR cache de claves compartidas
        this.mensajeCrypto.limpiarCache();
        
        // Cargar datos del usuario
        this.cargarUsuarioActual();
        
        // Esperar a que se descifre la clave privada
        await this.cargarClavePrivada(data.password, data.usuario);

        // Notificar cambio
        this.authStatusSubject.next(true); 
        
        return response;
      })
    );
  }

  
  // Descifrar clave privada y cargarla en memoria
  
  private async cargarClavePrivada(password: string, usuario: string): Promise<void> {
    try {
      // ✅ Buscar clave privada del usuario específico
      const encryptedData = this.cryptoService.obtenerClavePrivadaLocal(usuario);
      
      if (!encryptedData) {
        console.warn(`⚠️ Usuario ${usuario} sin claves ECDH. Generando nuevas claves...`);
        await this.generarClavesParaUsuarioExistente(password, usuario);
        return;
      }

      // Descifrar clave privada
      const privateKey = await this.cryptoService.descifrarClavePrivada(
        encryptedData,
        password
      );

      // Guardar en memoria
      this.cryptoService.setPrivateKey(privateKey);
      
      console.log(`✅ Clave privada de ${usuario} descifrada y cargada en memoria`);
      
    } catch (error) {
      console.error('❌ Error al descifrar clave privada:', error);
      console.warn('⚠️ Regenerando claves...');
      await this.generarClavesParaUsuarioExistente(password, usuario);
    }
  }

  
  // Generar claves ECDH para usuarios existentes
  
  private async generarClavesParaUsuarioExistente(password: string, usuario: string): Promise<void> {
    try {
      // 1. Generar par de claves ECDH
      const keyPair = await this.cryptoService.generarParECDH();
      
      // 2. Exportar clave pública
      const publicKeyBase64 = await this.cryptoService.exportarClavePublica(keyPair.publicKey);
      
      // 3. Cifrar clave privada
      const encryptedPrivateKey = await this.cryptoService.cifrarClavePrivada(
        keyPair.privateKey,
        password
      );
      
      // 4. Guardar clave privada cifrada en localStorage
      this.cryptoService.guardarClavePrivadaLocal(encryptedPrivateKey, usuario);
      
      // 5. Guardar en memoria
      this.cryptoService.setPrivateKey(keyPair.privateKey);
      
      // 6. Publicar clave pública en backend (SOBRESCRIBE la anterior)
      await this.claveService.publicarClavePublica({ 
        publicKey: publicKeyBase64 
      }).toPromise();
      
      console.log('✅ Claves ECDH generadas para usuario existente');
      
    } catch (error) {
      console.error('❌ Error al generar claves:', error);
      throw error;
    }
  }

  
  // Obtener usuario actual desde el backend
  
  obtenerUsuarioActual(): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.API_URL}/me`);
  }

  
  // Cargar usuario actual
  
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

  
  // Obtener ID del usuario actual
  
  obtenerIdUsuarioActual(): number | null {
    return this.usuarioActual?.idUsuario ?? null;
  }

  
  // Obtener usuario completo
  
  getUsuarioActual(): Usuario | null {
    return this.usuarioActual;
  }

  
  // LOGOUT
  
  logout(): Observable<any> {
    return this.http.post(`${this.API_URL}/logout`, {}).pipe(
      tap(() => {
        this.tokenService.eliminarToken();
        this.usuarioActual = null;
        
        // Limpiar claves
        this.cryptoService.limpiarClaves();
        this.mensajeCrypto.limpiarCache();

        // Notificar cambio
        this.authStatusSubject.next(false);
        
        console.log('✅ Sesión cerrada - Claves conservadas en localStorage');
      })
    );
  }

  
  // Verificar autenticación
  estaAutenticado(): boolean {
    const token = this.tokenService.obtenerToken();
    
    if (!token) {
      return false;
    }

    // ✅ Verificar si el token no ha expirado
    return this.tokenService.tieneToken() && !this.tokenService.tokenExpirado(token);
  }
}