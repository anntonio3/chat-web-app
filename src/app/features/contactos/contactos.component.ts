import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ContactoService } from '../../core/services/contacto.service';
import { Contacto } from '../../core/models/contacto.model';

@Component({
  selector: 'app-contactos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contactos.component.html',
  styleUrls: ['./contactos.component.css']
})
export class ContactosComponent implements OnInit {

  contactos: Contacto[] = [];
  mostrarFormulario = false;

  // Form agregar (✅ CAMBIADO)
  usuarioContacto = '';  // ✅ Ahora es username
  nombreContacto = '';

  constructor(
    private contactoService: ContactoService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.cargarContactos();
  }

  cargarContactos(): void {
    this.contactoService.listarContactos().subscribe({
      next: data => {
        this.contactos = data;
        console.log('📋 Contactos cargados:', data);
      },
      error: err => console.error('❌ Error al cargar contactos:', err)
    });
  }

  agregarContacto(): void {
    if (!this.usuarioContacto.trim() || !this.nombreContacto.trim()) {
      alert('Completa todos los campos');
      return;
    }

    this.contactoService.agregarContacto({
      usuarioContacto: this.usuarioContacto.trim(),  // ✅ Enviar username
      nombre: this.nombreContacto.trim()
    }).subscribe({
      next: () => {
        console.log('✅ Contacto agregado correctamente');
        this.nombreContacto = '';
        this.usuarioContacto = '';
        this.mostrarFormulario = false;
        this.cargarContactos();
      },
      error: err => {
        console.error('❌ Error al agregar contacto:', err);
        if (err.error?.message) {
          alert(err.error.message);
        } else {
          alert('Error al agregar contacto');
        }
      }
    });
  }

  irAlChat(contacto: Contacto): void {
    if (contacto.idChatPrivado) {
      this.router.navigate(['/chat', contacto.idChatPrivado]);
    } else {
      this.router.navigate(['/chat', 'nuevo'], {
        queryParams: {
          idDestinatario: contacto.idContactoUsuario,
          nombreContacto: contacto.nombre,
          fotoContacto: contacto.urlFoto
        }
      });
    }
  }
}
