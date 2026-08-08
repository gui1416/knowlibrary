import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from '../core/api.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <main class="login-page">
      <section class="login-story">
        <a class="brand brand-light" routerLink="/"
          ><span class="brand-mark">K</span><span>Knowlibrary</span></a
        >
        <div>
          <span class="eyebrow">Conhecimento que move o trabalho</span>
          <h1>Encontre respostas.<br />Compartilhe contexto.<br />Avance com clareza.</h1>
          <p>Uma biblioteca viva para processos, decis?es e tudo que sua equipe precisa saber.</p>
        </div>
        <small>Conte?do protegido, hist?rico completo e acesso sob medida.</small>
      </section>
      <section class="login-panel">
        <form class="login-card" (ngSubmit)="submit()">
          <span class="eyebrow">Acesso seguro</span>
          <h2>Que bom ter voc? aqui.</h2>
          <p>Entre com sua conta para acessar a biblioteca.</p>
          <label
            >E-mail<input
              name="email"
              type="email"
              [(ngModel)]="email"
              autocomplete="email"
              required
          /></label>
          <label
            >Senha<input
              name="password"
              type="password"
              [(ngModel)]="password"
              autocomplete="current-password"
              required
          /></label>
          @if (error()) {
            <div class="form-error">{{ error() }}</div>
          }
          <button class="button primary wide" [disabled]="loading()">
            {{ loading() ? 'Entrando?' : 'Entrar na biblioteca' }}
          </button>
          <p class="login-help">Primeiro acesso local: <strong>admin@knowlibrary.local</strong></p>
        </form>
      </section>
    </main>
  `,
})
export class LoginComponent {
  email = 'admin@knowlibrary.local';
  password = '';
  readonly loading = signal(false);
  readonly error = signal('');

  constructor(
    private readonly api: ApiService,
    private readonly router: Router,
  ) {}

  submit() {
    this.loading.set(true);
    this.error.set('');
    this.api
      .login(this.email, this.password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/library']),
        error: () =>
          this.error.set('N?o foi poss?vel entrar. Confira seus dados e tente novamente.'),
      });
  }
}
