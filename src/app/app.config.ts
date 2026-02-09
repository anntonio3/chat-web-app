import { routes } from './routes/app.routes';
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptors, withInterceptorsFromDi } from '@angular/common/http';
import { AuthInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptors';


export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),

    provideZoneChangeDetection({ eventCoalescing: true }),

    // HttpClient con interceptores del DI
    provideHttpClient(
      withInterceptors([errorInterceptor]),
      withInterceptorsFromDi()),

    // Registro del interceptor CLÁSICO
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    }
  ]
};
