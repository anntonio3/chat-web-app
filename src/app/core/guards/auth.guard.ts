import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TokenService } from '../services/token.service';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const tokenService = inject(TokenService);
  const authService = inject(AuthService);
  const router = inject(Router);

  if (tokenService.tieneToken()) {
    
    //Cargar usuario si no está cargado
    if (!authService.getUsuarioActual()) {
      authService.cargarUsuarioActual();
    }
    
    return true;
  }

  router.navigate(['/login']);
  return false;
};
