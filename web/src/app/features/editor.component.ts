import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService, KnowledgeNode } from '../core/api.service';

@Component({
  selector: 'app-editor',
  imports: [FormsModule],
  template: `
    <section class="page-heading compact">
      <div>
        <span class="eyebrow">Central editorial</span>
        <h1>Editor de conte?do</h1>
        <p>Escreva em HTML, revise com seguran?a e publique quando estiver pronto.</p>
      </div>
      <div class="heading-actions">
        <button class="button secondary" (click)="save()" [disabled]="!draft()">
          Salvar rascunho</button
        ><button class="button primary" (click)="publish()" [disabled]="!draft()">Publicar</button>
      </div>
    </section>
    <div class="editor-layout">
      <aside class="editor-tree">
        <strong>P?ginas</strong>
        @for (node of pages(); track node.id) {
          <button [class.active]="node.id === selectedId()" (click)="select(node)">
            <span>?</span>{{ node.title }}
          </button>
        } @empty {
          <p class="empty-small">Crie uma p?gina na ?rvore da biblioteca.</p>
        }
      </aside>
      <section class="editor-main">
        @if (draft()) {
          <div class="editor-toolbar">
            <span class="status-dot"></span><span>{{ status() }}</span
            ><span class="spacer"></span
            ><button [class.active]="mode() === 'split'" (click)="mode.set('split')">
              Dividido</button
            ><button [class.active]="mode() === 'code'" (click)="mode.set('code')">C?digo</button
            ><button [class.active]="mode() === 'preview'" (click)="mode.set('preview')">
              Preview
            </button>
          </div>
          <div class="editor-panes" [class.single]="mode() !== 'split'">
            @if (mode() !== 'preview') {
              <textarea
                class="code-editor"
                [(ngModel)]="html"
                (ngModelChange)="status.set('Altera??es n?o salvas')"
                spellcheck="false"
              ></textarea>
            }
            @if (mode() !== 'code') {
              <div class="preview-pane" [innerHTML]="html"></div>
            }
          </div>
        } @else {
          <div class="empty-state editor-empty">
            <span>?</span>
            <h3>Escolha uma p?gina</h3>
            <p>Selecione uma p?gina ? esquerda para editar o rascunho.</p>
          </div>
        }
      </section>
    </div>
  `,
})
export class EditorComponent implements OnInit {
  readonly pages = signal<KnowledgeNode[]>([]);
  readonly selectedId = signal('');
  readonly draft = signal<any | null>(null);
  readonly mode = signal<'split' | 'code' | 'preview'>('split');
  readonly status = signal('Pronto para editar');
  html = '';

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit() {
    this.api.knowledge().subscribe((nodes) => {
      this.pages.set(nodes.filter((node) => node.kind === 'PAGE'));
      const id = this.route.snapshot.paramMap.get('id');
      const selected = nodes.find((node) => node.id === id);
      if (selected) this.select(selected);
    });
  }

  select(node: KnowledgeNode) {
    this.selectedId.set(node.id);
    this.api.draft(node.id).subscribe((draft) => {
      this.draft.set(draft);
      this.html = draft.html;
      this.status.set('Rascunho carregado');
    });
  }

  save() {
    const draft = this.draft();
    if (!draft) return;
    this.status.set('Salvando?');
    this.api.saveDraft(this.selectedId(), this.html, draft.revision).subscribe({
      next: (saved) => {
        this.draft.set(saved);
        this.status.set('Todas as altera??es foram salvas');
      },
      error: () => this.status.set('Conflito ao salvar. Recarregue a p?gina.'),
    });
  }

  publish() {
    if (!this.draft()) return;
    this.api.publish(this.selectedId(), 'Publica??o pelo editor').subscribe({
      next: () => this.status.set('Publicado com sucesso'),
      error: () => this.status.set('N?o foi poss?vel publicar'),
    });
  }
}
