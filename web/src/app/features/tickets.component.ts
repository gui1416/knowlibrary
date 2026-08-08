import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';

@Component({
  selector: 'app-tickets',
  imports: [FormsModule],
  template: `
    <section class="page-heading compact">
      <div>
        <span class="eyebrow">Central de suporte</span>
        <h1>Chamados</h1>
        <p>Acompanhe d?vidas, sugest?es e problemas em um s? lugar.</p>
      </div>
      <button class="button primary" (click)="creating.set(true)">+ Novo chamado</button>
    </section>
    <div class="metric-row">
      <div>
        <span>Em aberto</span><strong>{{ count('OPEN') }}</strong>
      </div>
      <div>
        <span>Em andamento</span><strong>{{ count('IN_PROGRESS') }}</strong>
      </div>
      <div>
        <span>Resolvidos</span><strong>{{ count('RESOLVED') }}</strong>
      </div>
    </div>
    <section class="table-card">
      <div class="table-head">
        <strong>Seus chamados</strong><span>{{ tickets().length }} registros</span>
      </div>
      @for (ticket of tickets(); track ticket.id) {
        <div class="ticket-row">
          <span class="ticket-number">#{{ ticket.number }}</span
          ><span
            ><strong>{{ ticket.subject }}</strong
            ><small>{{ ticket.type }} ? atualizado recentemente</small></span
          ><span class="priority" [attr.data-priority]="ticket.priority">{{ ticket.priority }}</span
          ><span class="state">{{ ticket.state }}</span>
        </div>
      } @empty {
        <div class="empty-state">
          <span>?</span>
          <h3>Nenhum chamado</h3>
          <p>Quando precisar de ajuda, abra uma conversa com o suporte.</p>
        </div>
      }
    </section>
    @if (creating()) {
      <div class="modal-backdrop" (click)="creating.set(false)"></div>
      <form class="modal-card" (ngSubmit)="create()">
        <header>
          <div>
            <span class="eyebrow">Novo chamado</span>
            <h2>Como podemos ajudar?</h2>
          </div>
          <button type="button" class="icon-button" (click)="creating.set(false)">?</button>
        </header>
        <label>Assunto<input name="subject" [(ngModel)]="subject" required minlength="4" /></label>
        <label
          >Tipo<select name="type" [(ngModel)]="type">
            <option value="QUESTION">D?vida</option>
            <option value="BUG">Problema</option>
            <option value="SUGGESTION">Sugest?o</option>
            <option value="FEEDBACK">Feedback</option>
            <option value="ACCESS_PROBLEM">Acesso</option>
          </select></label
        >
        <label
          >Conte mais<textarea
            name="description"
            [(ngModel)]="description"
            rows="6"
            required
            minlength="10"
          ></textarea>
        </label>
        <footer>
          <button type="button" class="button secondary" (click)="creating.set(false)">
            Cancelar</button
          ><button class="button primary">Abrir chamado</button>
        </footer>
      </form>
    }
  `,
})
export class TicketsComponent implements OnInit {
  readonly tickets = signal<any[]>([]);
  readonly creating = signal(false);
  subject = '';
  description = '';
  type = 'QUESTION';

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.load();
  }
  load() {
    this.api.tickets().subscribe((items) => this.tickets.set(items));
  }
  count(state: string) {
    return this.tickets().filter((ticket) => ticket.state === state).length;
  }

  create() {
    this.api
      .createTicket({ subject: this.subject, description: this.description, type: this.type })
      .subscribe(() => {
        this.creating.set(false);
        this.subject = '';
        this.description = '';
        this.load();
      });
  }
}
