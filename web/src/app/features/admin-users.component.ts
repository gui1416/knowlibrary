import { Component, OnInit, signal } from '@angular/core';
import { ApiService } from '../core/api.service';

@Component({
  selector: 'app-admin-users',
  template: `
    <section class="page-heading compact">
      <div>
        <span class="eyebrow">Administra??o</span>
        <h1>Pessoas e acesso</h1>
        <p>Gerencie contas, pap?is, grupos e sess?es ativas.</p>
      </div>
      <button class="button primary">+ Convidar pessoa</button>
    </section>
    <section class="table-card">
      <div class="table-head">
        <strong>Usu?rios</strong><span>{{ users().length }} pessoas</span>
      </div>
      <div class="people-header">
        <span>Pessoa</span><span>Acesso</span><span>Status</span><span>Sess?es</span>
      </div>
      @for (user of users(); track user.id) {
        <div class="people-row">
          <span class="person"
            ><i>{{ initials(user.displayName) }}</i
            ><span
              ><strong>{{ user.displayName }}</strong
              ><small>{{ user.email }}</small></span
            ></span
          ><span>{{ roleNames(user) }}</span
          ><span class="status-pill" [class.muted]="user.status !== 'ACTIVE'">{{
            user.status
          }}</span
          ><span>{{ user.sessions?.length || 0 }} ativas</span>
        </div>
      } @empty {
        <div class="empty-state">
          <span>?</span>
          <h3>Nenhum usu?rio encontrado</h3>
        </div>
      }
    </section>
  `,
})
export class AdminUsersComponent implements OnInit {
  readonly users = signal<any[]>([]);
  constructor(private readonly api: ApiService) {}
  ngOnInit() {
    this.api.users().subscribe((users) => this.users.set(users));
  }
  initials(name: string) {
    return name
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }
  roleNames(user: any) {
    return user.roles?.map((item: any) => item.role.name).join(', ') || 'Sem papel';
  }
}
