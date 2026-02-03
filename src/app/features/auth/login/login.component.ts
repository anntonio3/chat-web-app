import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { AuthRequest } from '../../../core/models/auth.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {

  credenciales: AuthRequest = {
    usuario: '',
    password: ''
  };

  error: string | null = null;
  cargando = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  login(): void {
    this.error = null;
    this.cargando = true;

    this.authService.login(this.credenciales).subscribe({
      next: () => {
        console.log('Login exitoso');
        
        // Esperar a que se cargue el usuario antes de navegar
        setTimeout(() => {
          this.router.navigate(['/chats']);
          this.cargando = false;
        }, 500);
      },
      error: (err) => {
        console.error('Error en login:', err);
        this.error = 'Credenciales incorrectas';
        this.cargando = false;
      }
    });
  }
}

