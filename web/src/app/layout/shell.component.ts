import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiService, SessionUser } from '../core/api.service';

@Component({
  selector: 'app-shell',
  imports: [FormsModule, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="app-shell">
      <aside class="sidebar" [class.open]="menuOpen()">
        <a class="brand" routerLink="/library"
          ><span class="brand-mark">K</span><span>Knowlibrary</span></a
        >
        <nav>
          <span class="nav-label">Biblioteca</span>
          <a routerLink="/library" routerLinkActive="active"><span>?</span> In?cio</a>
          <a routerLink="/library" [queryParams]="{ view: 'all' }"
            ><span>?</span> Todo o conte?do</a
          >
          <span class="nav-label">Trabalho</span>
          <a routerLink="/editor" routerLinkActive="active"><span>?</span> Editor</a>
          <a routerLink="/tickets" routerLinkActive="active"><span>?</span> Chamados</a>
          <span class="nav-label">Gest?o</span>
          <a routerLink="/admin/users" routerLinkActive="active"><span>?</span> Pessoas e acesso</a>
        </nav>
        <div class="sidebar-foot">
          <div class="avatar">{{ initials() }}</div>
          <div>
            <strong>{{ user()?.displayName || 'Usu?rio' }}</strong
            ><small>{{ user()?.email }}</small>
          </div>
          <button class="icon-button" title="Sair" (click)="logout()">?</button>
        </div>
      </aside>
      <div class="workspace">
        <header class="topbar">
          <button class="icon-button mobile-only" (click)="menuOpen.set(!menuOpen())">?</button>
          <div class="quick-search">
            <span>?</span
            ><input
              placeholder="Busque em toda a biblioteca?"
              (keyup.enter)="goSearch(search.value)"
              #search
            /><kbd>?</kbd>
          </div>
          <div class="top-actions">
            <button class="assistant-button" (click)="assistantOpen.set(true)">
              ? Perguntar ? IA
            </button>
            <button
              class="icon-button notification-button"
              (click)="notificationsOpen.set(!notificationsOpen())"
            >
              ?<i>{{ unread() }}</i>
            </button>
          </div>
          @if (notificationsOpen()) {
            <section class="notification-popover">
              <div class="popover-title">
                <strong>Notifica??es</strong><span>{{ unread() }} novas</span>
              </div>
              @for (item of notifications(); track item.id) {
                <button (click)="read(item)">
                  <span class="notification-dot" [class.read]="item.readAt"></span>
                  <span
                    ><strong>{{ item.title }}</strong
                    ><small>{{ item.body }}</small></span
                  >
                </button>
              } @empty {
                <p class="empty-small">Tudo em dia por aqui.</p>
              }
            </section>
          }
        </header>
        <main class="content"><router-outlet /></main>
      </div>
    </div>
    @if (assistantOpen()) {
      <div class="assistant-backdrop" (click)="assistantOpen.set(false)"></div>
      <aside class="assistant-panel">
        <header>
          <div>
            <span class="eyebrow">Assistente da biblioteca</span>
            <h2>Como posso ajudar?</h2>
          </div>
          <button class="icon-button" (click)="assistantOpen.set(false)">?</button>
        </header>
        <div class="assistant-body">
          <div class="ai-welcome">
            <span>?</span>
            <p>
              Fa?o buscas apenas no conte?do publicado que voc? pode acessar e mostro as fontes
              usadas.
            </p>
          </div>
          @if (answer()) {
            <div class="ai-answer">{{ answer() }}</div>
          }
        </div>
        <form class="assistant-compose" (ngSubmit)="ask()">
          <textarea
            name="question"
            [(ngModel)]="question"
            placeholder="Pergunte sobre um processo, decis?o ou documento?"
            rows="3"
          ></textarea>
          <button class="button primary" [disabled]="asking()">
            {{ asking() ? 'Buscando?' : 'Perguntar' }}
          </button>
        </form>
      </aside>
    }
  `,
})
export class ShellComponent implements OnInit {
  readonly user = signal<SessionUser | null>(null);
  readonly notifications = signal<any[]>([]);
  readonly menuOpen = signal(false);
  readonly notificationsOpen = signal(false);
  readonly assistantOpen = signal(false);
  readonly asking = signal(false);
  readonly answer = signal('');
  question = '';
  conversationId?: string;

  constructor(
    private readonly api: ApiService,
    private readonly router: Router,
  ) {}

  ngOnInit() {
    this.api.me().subscribe(({ user }) => this.user.set(user));
    this.api
      .notifications()
      .subscribe({ next: (items) => this.notifications.set(items), error: () => undefined });
  }

  initials() {
    return (this.user()?.displayName || 'U')
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }

  unread() {
    return this.notifications().filter((item) => !item.readAt).length;
  }

  goSearch(query: string) {
    void this.router.navigate(['/library'], { queryParams: { q: query } });
  }

  read(item: any) {
    if (!item.readAt) {
      this.api
        .readNotification(item.id)
        .subscribe(() =>
          this.notifications.update((all) =>
            all.map((current) =>
              current.id === item.id ? { ...current, readAt: new Date().toISOString() } : current,
            ),
          ),
        );
    }
  }

  ask() {
    if (!this.question.trim()) return;
    this.asking.set(true);
    this.api.ask(this.question, this.conversationId).subscribe({
      next: (result) => {
        this.conversationId = result.conversationId;
        this.answer.set(result.message.content);
        this.question = '';
        this.asking.set(false);
      },
      error: (error) => {
        this.answer.set(error.error?.message || 'N?o foi poss?vel consultar o assistente agora.');
        this.asking.set(false);
      },
    });
  }

  logout() {
    this.api.logout().subscribe({ next: () => void this.router.navigate(['/login']) });
  }
}
