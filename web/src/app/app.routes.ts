import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { AdminUsersComponent } from './features/admin-users.component';
import { EditorComponent } from './features/editor.component';
import { LibraryComponent } from './features/library.component';
import { LoginComponent } from './features/login.component';
import { TicketsComponent } from './features/tickets.component';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: 'library', component: LibraryComponent, title: 'Biblioteca ? Knowlibrary' },
      { path: 'editor', component: EditorComponent, title: 'Editor ? Knowlibrary' },
      { path: 'editor/:id', component: EditorComponent, title: 'Editor ? Knowlibrary' },
      { path: 'tickets', component: TicketsComponent, title: 'Chamados ? Knowlibrary' },
      { path: 'admin/users', component: AdminUsersComponent, title: 'Pessoas ? Knowlibrary' },
      { path: '', pathMatch: 'full', redirectTo: 'library' },
    ],
  },
  { path: '**', redirectTo: 'library' },
];
