import { Routes } from '@angular/router';
import { LoginComponent } from '../features/auth/login/login.component';
import { MainLayoutComponent } from '../shared/components/main-layout/main-layout.component';
import { authGuard } from '../core/guards/auth.guard';

export const routes: Routes = [
  // ========== RUTAS PÚBLICAS ==========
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

  // ========== RUTAS PRIVADAS (TODAS DENTRO DEL LAYOUT) ==========
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'contactos',
        loadComponent: () =>
          import('../features/contactos/contactos.component')
            .then(m => m.ContactosComponent)
      },
      {
        path: 'chats',
        loadComponent: () =>
          import('../features/chat/chat-list/chat-list.component')
            .then(m => m.ChatListComponent)
      },
      {
        path: 'grupos',
        loadComponent: () =>
          import('../features/grupos/grupo-list/grupo-list.component')
            .then(m => m.GrupoListComponent)
      },
      {
        path: 'chat/:id',
        loadComponent: () =>
          import('../features/chat/chat-view/chat-view.component')
            .then(m => m.ChatViewComponent)
      },
      {
        path: 'perfil',
        loadComponent: () =>
          import('../features/perfil/perfil-view/perfil-view.component')
            .then(m => m.PerfilViewComponent)
      },
      {
        path: 'perfil/editar',
        loadComponent: () =>
          import('../features/perfil/perfil-edit/perfil-edit.component')
            .then(m => m.PerfilEditComponent)
      },
      {
        path: 'grupos/crear',
        loadComponent: () =>
          import('../features/grupos/grupo-crear/grupo-crear.component')
            .then(m => m.GrupoCrearComponent)
      },
      {
        path: 'grupos/:id/miembros',
        loadComponent: () =>
          import('../features/grupos/grupo-miembros/grupo-miembros.component')
            .then(m => m.GrupoMiembrosComponent)
      },
      {
        path: '',
        redirectTo: 'chats',
        pathMatch: 'full'
      }
    ]
  },

  { path: '**', redirectTo: 'chats' }
];
