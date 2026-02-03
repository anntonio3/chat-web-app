import { UsuarioService } from './../../core/services/usuario.service';
import { Component, OnInit } from '@angular/core';
import { TestService } from '../../core/services/test.service';
import { ContactoService } from '../../core/services/contacto.service';
import { Router } from '@angular/router';
import { Contacto } from '../../core/models/contacto.model';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-contactos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contactos.component.html',
  styleUrl: './contactos.component.css'
})
export class ContactosComponent implements OnInit{

  contactos: Contacto[] = [];

  idUsuario!: number;

  // form agregar
  idContactoUsuario!: number;
  nombreContacto = '';

  constructor(
    private contactoService: ContactoService,
    private usuarioService: UsuarioService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarContactos();
    console.log(this.contactos)
  }

  cargarContactos(): void {
    this.contactoService.listarContactos().subscribe({
      next: data => this.contactos = data,
      error: err => console.error(err)
    });
  }

  agregarContacto(): void {
    this.contactoService.agregarContacto({
      idContactoUsuario: this.idContactoUsuario,
      nombre: this.nombreContacto
    }).subscribe({
      next: () => {
        console.log('Contacto agregado correctamente');
        this.nombreContacto = '';
        this.idContactoUsuario = 0;
        this.cargarContactos();
      },
      error: err => {
        console.error('Error al agregar contacto:', err);
        // Mostrar mensaje al usuario
        if (err.error?.message) {
          alert(err.error.message); 
        }
      }
    });
}

  irAlChat(contacto: Contacto): void {
    if (contacto.idChatPrivado) {
      this.router.navigate(['/chat', contacto.idChatPrivado]);
    }
  }


}
