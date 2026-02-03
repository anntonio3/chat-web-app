import { Routes } from '@angular/router';
import { LoginComponent } from '../features/auth/login/login.component';
import { authGuard } from '../core/guards/auth.guard';


export const routes: Routes = [
  // Públicas
  {
    path: 'login',
    component: LoginComponent
  },
  {
    path: 'register',
    loadComponent: () =>
      import('../features/auth/register/register.component')
        .then(m => m.RegisterComponent)
  },

  // Privadas
  {
    path: 'contactos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/contactos/contactos.component')
        .then(m => m.ContactosComponent)
  },

  //  Lista de chats
  {
    path: 'chats',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/chat/chat-list/chat-list.component')
        .then(m => m.ChatListComponent)
  },

  // Vista de chat específico 
  {
    path: 'chat/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/chat/chat-view/chat-view.component')
        .then(m => m.ChatViewComponent)
  },

  // Lista de grupos
  {
    path: 'grupos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/grupos/grupo-list/grupo-list.component')
        .then(m => m.GrupoListComponent)
  },

  // Crear grupo
  {
    path: 'grupos/crear',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/grupos/grupo-crear/grupo-crear.component')
        .then(m => m.GrupoCrearComponent)
  },

  // Gestionar miembros del grupo
  {
    path: 'grupos/:id/miembros',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/grupos/grupo-miembros/grupo-miembros.component')
        .then(m => m.GrupoMiembrosComponent)
  },

  // Ver perfil
  {
    path: 'perfil',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/perfil/perfil-view/perfil-view.component')
        .then(m => m.PerfilViewComponent)
  },

  // Editar perfil
  {
    path: 'perfil/editar',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../features/perfil/perfil-edit/perfil-edit.component')
        .then(m => m.PerfilEditComponent)
  },

  // Redirecciones
  { path: '', redirectTo: 'chats', pathMatch: 'full' }, // CAMBIADO a chats
  { path: '**', redirectTo: 'chats' }


  

];
