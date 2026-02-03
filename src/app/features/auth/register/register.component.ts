import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../../core/services/auth.service';
import { RegisterRequest } from '../../../core/models/auth.model';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css']
})
export class RegisterComponent {

  formulario: RegisterRequest = {
    nombre: '',
    usuario: '',
    password: ''
  };

  confirmarPassword = '';
  error: string | null = null;
  cargando = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  registrarse(): void {
    this.error = null;

    // Validaciones
    if (!this.formulario.nombre || !this.formulario.usuario || !this.formulario.password) {
      this.error = 'Todos los campos son obligatorios';
      return;
    }

    if (this.formulario.password !== this.confirmarPassword) {
      this.error = 'Las contraseñas no coinciden';
      return;
    }

    if (this.formulario.password.length < 6) {
      this.error = 'La contraseña debe tener al menos 6 caracteres';
      return;
    }

    this.cargando = true;

    this.authService.register(this.formulario).subscribe({
      next: () => {
        console.log('Registro exitoso');
        alert('¡Cuenta creada exitosamente! Ahora puedes iniciar sesión.');
        this.router.navigate(['/login']);
      },
      error: (err) => {
        console.error('Error en registro:', err);
        
        // Manejar error específico del backend
        if (err.error?.message) {
          this.error = err.error.message;
        } else if (err.status === 400 || err.error) {
          this.error = 'El nombre de usuario ya existe';
        } else {
          this.error = 'Error al crear la cuenta. Intenta nuevamente.';
        }
        
        this.cargando = false;
      }
    });
  }
}
