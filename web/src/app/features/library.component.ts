import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService, KnowledgeNode } from '../core/api.service';

@Component({
  selector: 'app-library',
  imports: [RouterLink],
  template: `
    <section class="page-heading">
      <div>
        <span class="eyebrow">Biblioteca de conhecimento</span>
        <h1>O que voc? quer descobrir hoje?</h1>
        <p>Navegue pelas cole??es ou encontre uma resposta em segundos.</p>
      </div>
      <a class="button secondary" routerLink="/editor">+ Novo conte?do</a>
    </section>
    <section class="hero-search">
      <span>?</span
      ><input
        [value]="query()"
        (input)="search($any($event.target).value)"
        placeholder="Busque por t?tulo, assunto ou palavra-chave?"
      />
    </section>
    @if (query()) {
      <section class="section-block">
        <div class="section-title">
          <div>
            <span class="eyebrow">Resultados</span>
            <h2>Encontrados para ?{{ query() }}?</h2>
          </div>
        </div>
        <div class="result-list">
          @for (item of results(); track item.id) {
            <button class="result-card" (click)="open(item.path, item.id)">
              <span class="file-icon">?</span
              ><span
                ><strong>{{ item.title }}</strong
                ><small>{{ item.path }}</small>
                <p>{{ item.snippet }}</p></span
              ><span>?</span>
            </button>
          } @empty {
            <div class="empty-state">
              <span>?</span>
              <h3>Nenhum resultado ainda</h3>
              <p>Tente usar palavras diferentes ou mais abrangentes.</p>
            </div>
          }
        </div>
      </section>
    } @else {
      <section class="section-block">
        <div class="section-title">
          <div>
            <span class="eyebrow">Cole??es</span>
            <h2>Explore o conhecimento</h2>
          </div>
          <span>{{ nodes().length }} itens</span>
        </div>
        <div class="collection-grid">
          @for (node of roots(); track node.id; let index = $index) {
            <button
              class="collection-card"
              (click)="node.kind === 'PAGE' && open(node.path, node.id)"
            >
              <span class="collection-index">0{{ index + 1 }}</span>
              <span class="collection-icon">{{ node.kind === 'FOLDER' ? '?' : '?' }}</span>
              <h3>{{ node.title }}</h3>
              <p>
                {{
                  node.summary ||
                    (node.kind === 'FOLDER'
                      ? childCount(node.id) + ' conte?dos organizados'
                      : 'P?gina de conhecimento')
                }}
              </p>
              <span class="card-link">Explorar <b>?</b></span>
            </button>
          } @empty {
            <div class="empty-state">
              <span>?</span>
              <h3>A biblioteca est? pronta</h3>
              <p>Crie a primeira pasta ou p?gina para come?ar.</p>
            </div>
          }
        </div>
      </section>
      <section class="section-block recent-section">
        <div class="section-title">
          <div>
            <span class="eyebrow">Atualiza??es</span>
            <h2>Publicado recentemente</h2>
          </div>
        </div>
        <div class="recent-grid">
          @for (node of published(); track node.id) {
            <button (click)="open(node.path, node.id)">
              <span class="file-icon">?</span
              ><span
                ><strong>{{ node.title }}</strong
                ><small>{{ node.path }}</small></span
              ><span class="status-pill">Publicado</span>
            </button>
          }
        </div>
      </section>
    }
    @if (page()) {
      <div class="reader-backdrop" (click)="page.set(null)"></div>
      <article class="reader-panel">
        <button class="icon-button reader-close" (click)="page.set(null)">?</button>
        <span class="eyebrow">{{ page().node.path }}</span>
        <h1>{{ page().node.title }}</h1>
        <div class="published-content" [innerHTML]="page().version.sanitizedHtml"></div>
      </article>
    }
  `,
})
export class LibraryComponent implements OnInit, OnDestroy {
  readonly nodes = signal<KnowledgeNode[]>([]);
  readonly query = signal('');
  readonly results = signal<any[]>([]);
  readonly page = signal<any | null>(null);
  readonly roots = computed(() => this.nodes().filter((node) => !node.parentId));
  readonly published = computed(() =>
    this.nodes()
      .filter((node) => node.published)
      .slice(0, 6),
  );
  private subscription?: Subscription;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit() {
    this.api
      .knowledge()
      .subscribe({ next: (nodes) => this.nodes.set(nodes), error: () => this.nodes.set([]) });
    this.subscription = this.route.queryParamMap.subscribe((params) =>
      this.search(params.get('q') || ''),
    );
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
    if (this.timer) clearTimeout(this.timer);
  }

  childCount(id: string) {
    return this.nodes().filter((node) => node.parentId === id).length;
  }

  search(value: string) {
    this.query.set(value);
    if (this.timer) clearTimeout(this.timer);
    if (value.trim().length < 2) {
      this.results.set([]);
      return;
    }
    this.timer = setTimeout(
      () => this.api.search(value).subscribe((result) => this.results.set(result.items)),
      250,
    );
  }

  open(path: string, nodeId?: string) {
    (nodeId ? this.api.publishedForUser(nodeId) : this.api.published(path)).subscribe({
      next: (page) => this.page.set(page),
    });
  }
}
