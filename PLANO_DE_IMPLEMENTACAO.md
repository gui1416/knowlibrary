# Biblioteca de Conhecimento — Plano de Implementação

## 1. Identificação

- **Status:** aprovado para execução
- **Épico Jira:** [DEV-4 — Biblioteca de Conhecimento](https://guirmdev.atlassian.net/browse/DEV-4)
- **Projeto Jira:** `DEV`
- **Responsável pelo backlog:** Guilherme Rabelo Machado
- **Raiz do produto:** diretório atual `knowlibrary`
- **Fontes funcionais:** `Biblioteca de Conhecimento — Plano Completo do Sistema.md` e `Biblioteca_Prototipo_Telas.html`

Este documento transforma a especificação funcional e o protótipo navegável em um roteiro implementável. O produto parte de um diretório documental, sem aplicação ou histórico Git disponível, portanto a primeira entrega é a fundação do monorepositório.

## 2. Resultado esperado

Entregar uma plataforma web interna para criar, organizar, publicar, proteger e consultar conhecimento em HTML, com:

- portal público e área autenticada;
- painel administrativo e árvore hierárquica;
- edição, revisão, versionamento e agendamento de conteúdo;
- RBAC e ACL hierárquica por usuário, papel e grupo;
- pesquisa autorizada;
- chamados, chat e notificações em tempo real;
- assistente de IA com RAG e fontes;
- auditoria, observabilidade, backups e implantação reproduzível.

O escopo não inclui S3, MinIO, buckets, CDN própria, microsserviços, Kafka, RabbitMQ ou Kubernetes. Imagens de chamados permanecem em Base64 no PostgreSQL, conforme a especificação aprovada.

## 3. Arquitetura e decisões obrigatórias

### 3.1 Organização do monorepositório

O diretório atual será a raiz do monorepositório, sem criar outra pasta `knowledge-library` dentro dele.

```text
Estrutura executada:

- `/api`: backend NestJS, Prisma e worker;
- `/web`: frontend Angular;
- `/docker`: imagens, proxy e inicialização do PostgreSQL;
- `/packages/contracts`: contratos compartilhados;
- `docker-compose.yml`: PostgreSQL, Redis, API, worker, web e Traefik.
```

### 3.2 Contratos públicos

- REST sob `/api/v1`, com OpenAPI gerado a partir dos DTOs.
- Famílias de recursos: `/auth`, `/sessions`, `/users`, `/roles`, `/groups`, `/knowledge`, `/pages`, `/publishing`, `/schedules`, `/search`, `/tickets`, `/notifications`, `/ai`, `/audit` e `/settings`.
- Erros usam `{ code, message, details?, requestId }` e códigos HTTP coerentes; conflito de revisão retorna `409`.
- Listas potencialmente grandes usam cursor: `{ items, pageInfo: { cursor?, hasNextPage } }`.
- Mutações concorrentes enviam `revision`; o backend incrementa a revisão somente após gravação bem-sucedida.
- Sessões usam token opaco em cookie `HttpOnly`, `Secure` e `SameSite`, com proteção CSRF. Tokens de sessão são armazenados somente como hash.
- Socket.IO autentica a sessão e publica eventos `presence.updated`, `ticket.message.created`, `notification.created` e `publication.updated`.
- Jobs BullMQ carregam `jobId`, `requestId`, versão do payload e chave de idempotência.
- Adaptadores de IA mantêm os contratos:

```ts
interface LlmProvider {
  chat(request: ChatRequest): Promise<ChatResponse>;
}

interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
}
```

### 3.3 Dados e invariantes

- `KnowledgeNode` usa `parentId`, `kind`, `slug`, `position`, caminho materializado e `revision`; `(parentId, slug)` é único.
- Movimentações bloqueiam ciclos e excesso de profundidade, recalculam descendentes e criam `RouteRedirect` na mesma transação.
- Uma página nasce com `PageDraft`; `PageVersion` é imutável e `PublishedPage` aponta para a versão vigente.
- O HTML é sanitizado no backend. O preview do frontend replica a política, mas nunca é a fonte de segurança.
- A rota oculta `/s/{token}` é estável e independente do caminho hierárquico.
- `AccessControlEntry` referencia principal `USER`, `ROLE` ou `GROUP`, efeito `ALLOW` ou `DENY` e uma ou mais permissões.
- Regra de ACL: entradas explícitas do nó prevalecem sobre herdadas; no mesmo nível, `DENY` prevalece; a herança pode ser interrompida; ausência de concessão em conteúdo privado resulta em negação.
- `TicketAttachment.base64Content` armazena Base64, mas a leitura ocorre preferencialmente por endpoint autenticado que devolve bytes.
- `DocumentChunk` pertence a uma versão publicada e só fica ativo depois que toda a nova indexação termina; a troca de versões do índice é atômica.
- Datas de agendamento são persistidas em UTC junto do fuso IANA informado pelo usuário.
- Segredos de provedores de IA são criptografados com chave externa à base e nunca retornados integralmente.

## 4. Ondas de entrega

| Onda | Objetivo | Tickets |
|---|---|---|
| 0 | Fundação técnica e contratos | KL-01, KL-02 |
| 1 | Núcleo seguro e conteúdo hierárquico | KL-03, KL-04, KL-05 |
| 2 | Autoria, governança e autorização | KL-06, KL-07, KL-08, KL-09 |
| 3 | Portal e descoberta | KL-10, KL-11 |
| 4 | Suporte e colaboração em tempo real | KL-12, KL-13 |
| 5 | Provedores e assistente de IA | KL-14, KL-15 |
| 6 | Operação, segurança e lançamento | KL-16, KL-17 |

Itens sem dependência direta dentro de uma onda podem avançar em paralelo. Uma onda não precisa esperar integralmente pela anterior: somente os vínculos indicados em cada ticket são bloqueantes.

## 5. Backlog de implementação

### KL-01 — Estruturar monorepo, ambientes locais e baseline de CI

- **Tipo:** Tarefa
- **Prioridade:** High
- **Dependências:** nenhuma

**Objetivo:** criar uma base reproduzível para desenvolvimento, testes e build.

**Entregas:**

- configurar pnpm e Nx com `/web`, `/api`, o worker em `/api` e pacotes compartilhados;
- adicionar lint, formatação verificada, testes, build e checagem de tipos sem reescrita automática no CI;
- subir PostgreSQL/pgvector e Redis por Docker Compose, com health checks e volumes locais;
- centralizar configuração de ambiente validada, sem segredos versionados;
- documentar bootstrap, comandos e convenções em README e ADRs iniciais.

**Critérios de aceite:**

- um ambiente limpo instala dependências e executa lint, testes e build com comandos da raiz;
- API, web e worker iniciam localmente e reportam saúde;
- CI falha diante de erro de tipo, lint, teste ou build;
- nenhum segredo real ou artefato gerado é incluído no controle de versão.

### KL-02 — Implementar modelo de dados, contratos compartilhados e convenções de API/jobs

- **Tipo:** Tarefa
- **Prioridade:** High
- **Dependências:** KL-01

**Objetivo:** estabelecer persistência, contratos e padrões transversais antes dos módulos funcionais.

**Entregas:**

- criar schema Prisma e migrações iniciais para as entidades definidas na especificação;
- habilitar `pgvector` e `pg_trgm`, índices, constraints e estratégia de soft delete;
- implementar envelope de erro, paginação por cursor, revisão otimista, validação e documentação OpenAPI;
- versionar contratos de eventos Socket.IO e payloads BullMQ;
- disponibilizar factories de teste, banco isolado e limpeza determinística.

**Critérios de aceite:**

- migrações sobem em banco vazio e são verificadas no CI;
- constraints impedem relações inválidas e duplicidade de slug por pai;
- contratos compartilhados compilam para web, API e worker sem dependência circular;
- jobs duplicados podem ser identificados por chave de idempotência.

### KL-03 — Implementar autenticação, sessões e recuperação segura de senha

- **Tipo:** História
- **Prioridade:** High
- **Dependências:** KL-01, KL-02
- **Requisitos:** RF-042, RF-043, RF-045, RF-047

**Objetivo:** permitir acesso autenticado seguro e administração do ciclo de vida das sessões.

**Entregas:** login, logout, sessão atual, Argon2id, cookies seguros, CSRF, expiração, revogação, reset com token único, senha temporária, alteração obrigatória e bloqueio progressivo por tentativas inválidas.

**Critérios de aceite:**

- credenciais válidas criam sessão revogável; inválidas não revelam se a conta existe;
- logout, reset e revogação administrativa invalidam as sessões aplicáveis;
- token de reset expira, é de uso único e nunca é persistido em texto puro;
- conta bloqueada ou desativada não autentica;
- navegador, SO, IP aproximado, criação e última atividade ficam disponíveis à administração.

### KL-04 — Implementar administração de usuários, papéis, grupos e permissões globais

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-03
- **Requisitos:** RF-035, RF-036, RF-041, RF-043, RF-045, RF-046

**Objetivo:** entregar gestão administrativa completa de identidades e RBAC.

**Entregas:** CRUD e exclusão lógica de usuários, convite, estados de conta, papéis, grupos, catálogo de permissões, vínculos, flags, tela administrativa, consulta/revogação de sessões e auditoria dos comandos críticos.

**Critérios de aceite:**

- somente usuários autorizados acessam cada operação administrativa;
- alterações de papel, grupo e flag afetam novas autorizações imediatamente;
- exclusão é lógica e preserva autoria e auditoria;
- a senha atual nunca é exibida;
- o painel reproduz os estados e fluxos previstos no protótipo.

### KL-05 — Implementar árvore de conhecimento, slugs, movimentação e redirecionamentos

- **Tipo:** História
- **Prioridade:** High
- **Dependências:** KL-02
- **Requisitos:** RF-007 a RF-013

**Objetivo:** disponibilizar a estrutura hierárquica que determina organização e rotas.

**Entregas:** criação de pastas e páginas, ordenação, duplicação, arquivamento, restauração, drag and drop, normalização de slug, palavras reservadas, limite de profundidade, rota oculta estável e redirecionamentos permanentes.

**Critérios de aceite:**

- páginas sempre possuem rascunho HTML associado;
- movimentos inválidos, ciclos e slugs irmãos duplicados são rejeitados;
- uma movimentação recalcula a subárvore de forma atômica;
- a rota anterior responde com `308` para a rota vigente;
- falha durante a transação não deixa caminhos ou posições parcialmente atualizados.

### KL-06 — Implementar editor HTML, preview isolado, importação, exportação e autosave

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-05
- **Requisitos:** RF-014 a RF-020

**Objetivo:** permitir autoria segura de HTML sem alterar automaticamente o conteúdo publicado.

**Entregas:** Monaco em modos código/preview/dividido, `iframe sandbox`, política de sanitização, importação `.html`/`.htm`, exportação, extração do `body`, autosave com debounce, recuperação local e detecção de conflito por revisão.

**Critérios de aceite:**

- scripts, handlers, URLs `javascript:`, objetos, embeds e iframes não permitidos são removidos ou rejeitados;
- o preview não acessa cookies, storage ou navegação administrativa;
- autosave mostra todos os estados previstos e nunca publica;
- revisão desatualizada retorna `409` sem sobrescrever o trabalho concorrente;
- importação valida extensão, MIME, assinatura e tamanho antes de salvar o rascunho.

### KL-07 — Implementar fluxo editorial, versionamento, comparação e restauração

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-06
- **Requisitos:** RF-021 a RF-025

**Objetivo:** separar autoria e publicação e preservar um histórico confiável.

**Entregas:** máquina de estados editorial, revisão/aprovação conforme permissões, publicação atômica, versões imutáveis, hash, resumo da mudança, comparação, restauração e republicação.

**Critérios de aceite:**

- alterações no rascunho não modificam a versão pública;
- transições inválidas ou sem permissão são bloqueadas;
- cada publicação cria exatamente uma versão imutável;
- restauração cria novo rascunho ou nova publicação sem alterar versões antigas;
- comparação identifica mudanças de conteúdo entre duas versões.

### KL-08 — Implementar agendamentos de publicação e flags operacionais de páginas

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-07
- **Requisitos:** RF-026 a RF-034

**Objetivo:** automatizar lançamentos e comunicar estados operacionais do conteúdo.

**Entregas:** publicação e despublicação agendada, locks, repetição idempotente, calendário administrativo, flags configuráveis, janela de validade, bloqueio opcional e páginas de manutenção ou lançamento.

**Critérios de aceite:**

- o job executa uma única publicação lógica mesmo após repetição;
- fuso informado é convertido corretamente para UTC;
- falha mantém a página não publicada, registra tentativa e gera evento de notificação;
- flags respeitam data inicial/final e suas opções de acesso, menu, busca e preview;
- administradores podem inspecionar, repetir ou reagendar uma falha.

### KL-09 — Implementar ACL hierárquica e cálculo de permissões efetivas

- **Tipo:** História
- **Prioridade:** High
- **Dependências:** KL-03, KL-04, KL-05
- **Requisitos:** RF-037 a RF-040

**Objetivo:** aplicar autorização consistente em cada nó e explicar a origem da decisão.

**Entregas:** ACL por usuário, papel e grupo; `ALLOW`/`DENY`; herança; interrupção, conversão e restauração; permissões efetivas com rastreio; cache e invalidação; guards reutilizáveis.

**Critérios de aceite:**

- todas as APIs de conteúdo aplicam RBAC e ACL no backend;
- `DENY` vence `ALLOW` no mesmo nível e regras explícitas vencem herdadas;
- interrupção de herança impede considerar ancestrais anteriores;
- consulta efetiva informa resultado, principal, regra e ancestral de origem;
- mudança de ACL invalida cache para o nó e descendentes afetados.

### KL-10 — Implementar portal, navegação e visibilidades pública, privada e oculta

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-05, KL-09
- **Requisitos:** RF-001 a RF-006

**Objetivo:** entregar a experiência de consulta representada pelo protótipo.

**Entregas:** home, identidade visual, categorias, recentes, destaques, mais acessadas, comunicados, árvore autorizada, breadcrumb, artigo, navegação por teclado, histórico local e comportamentos de visibilidade.

**Critérios de aceite:**

- conteúdo público abre sem login; privado exige sessão e autorização;
- conteúdo oculto não aparece em árvore, home, busca pública ou sitemap e abre pelo token estável;
- menu e breadcrumb nunca revelam ancestrais inacessíveis;
- flags de manutenção, desenvolvimento e lançamento alteram a apresentação conforme configuração;
- os fluxos principais são responsivos e acessíveis por teclado.

### KL-11 — Implementar pesquisa autorizada e paleta Ctrl+K

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-09, KL-10
- **Requisitos:** RF-077 a RF-079

**Objetivo:** localizar conteúdo rapidamente sem expor páginas não autorizadas.

**Entregas:** indexação de título, caminho, texto, tags, resumo e categoria; ranking textual; filtros; snippets; paleta Ctrl+K; pesquisa administrativa de conteúdo oculto; atualização de índice após publicação.

**Critérios de aceite:**

- o backend elimina itens sem `READ` antes de retornar ou ranquear resultados;
- páginas ocultas aparecem somente na pesquisa administrativa autorizada;
- a paleta abre por teclado e oferece navegação completa sem mouse;
- publicação, retirada e alteração de ACL refletem na busca sem vazamento transitório;
- consulta típica atende à meta de até 500 ms no conjunto de dados de teste acordado.

### KL-12 — Implementar central de chamados, chat e anexos de imagem

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-03, KL-04, KL-05
- **Requisitos:** RF-048 a RF-059

**Objetivo:** permitir feedback, suporte e acompanhamento contextual dentro da plataforma.

**Entregas:** abertura e listagem, tipos, prioridade, estados, atribuição, transferência, mensagens, leitura, resolução, fechamento, reabertura, metadados técnicos e anexos PNG/JPEG/WebP.

**Critérios de aceite:**

- abertura registra usuário, página, rota, data e dados técnicos permitidos;
- transições de estado respeitam papel e regras do fluxo;
- anexos validam MIME e assinatura, removem EXIF, redimensionam, comprimem, calculam checksum e respeitam limites;
- Base64 não é repetido nas consultas de mensagens; endpoint autenticado devolve os bytes;
- usuário acessa apenas seus chamados, enquanto suporte segue permissões e atribuição.

### KL-13 — Implementar notificações em tempo real e presença online

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-03, KL-04, KL-12
- **Requisitos:** RF-044, RF-060 a RF-063

**Objetivo:** propagar eventos importantes e indicar disponibilidade sem usar Redis como armazenamento permanente.

**Entregas:** persistência de notificações, resolução de destinatários, contador, leitura individual/em massa, Socket.IO autenticado, rooms, Redis Pub/Sub, heartbeat, expiração de presença e atualização de `lastSeenAt`.

**Critérios de aceite:**

- eventos previstos criam uma única notificação persistente por destinatário;
- usuários recebem somente eventos autorizados;
- reconexão recupera notificações não lidas sem duplicá-las;
- presença expira automaticamente e funciona com múltiplas instâncias da API;
- entrega em tempo real atende à meta de até dois segundos em condições normais.

### KL-14 — Implementar gestão segura de provedores de LLM e embeddings

- **Tipo:** Tarefa
- **Prioridade:** Medium
- **Dependências:** KL-02, KL-03, KL-04
- **Requisitos:** RF-071 a RF-073

**Objetivo:** desacoplar o produto de um fornecedor e proteger configurações sensíveis.

**Entregas:** adaptadores de chat e embeddings, CRUD administrativo, criptografia de chave, máscara, teste de conexão, ativação, roteamento por finalidade, timeouts e auditoria. A primeira versão aceitará provedores OpenAI-compatible, Anthropic e Ollama sem fixar nomes de modelos.

**Critérios de aceite:**

- somente `ai.configure` administra provedores;
- uma chave gravada nunca é retornada integralmente nem registrada em logs;
- teste de conexão informa sucesso, latência ou erro sanitizado;
- desativar provedor em uso exige reatribuição ou bloqueia a operação;
- API e worker consomem apenas as interfaces, não SDKs diretamente fora dos adaptadores.

### KL-15 — Implementar assistente RAG com Ctrl+I, fontes e limites de uso

- **Tipo:** História
- **Prioridade:** Medium
- **Dependências:** KL-07, KL-09, KL-11, KL-14
- **Requisitos:** RF-064 a RF-070, RF-074 a RF-076

**Objetivo:** responder perguntas usando somente documentação publicada e autorizada.

**Entregas:** chat por página ou biblioteca, pipeline de extração/chunking/embeddings, busca vetorial, filtro de ACL, montagem de contexto, fontes, conversas, exclusão de histórico, limites por usuário/papel e tratamento de timeout.

**Critérios de aceite:**

- publicação agenda indexação idempotente e só ativa chunks completos da nova versão;
- conteúdo sem `READ`, oculto não autorizado ou versão antiga não chega ao provedor;
- modo página atual prioriza página, filhos autorizados e contexto hierárquico;
- respostas exibem as páginas efetivamente usadas como fonte;
- limites por minuto/dia e tamanho são aplicados no backend;
- testes de segurança comprovam ausência de vazamento por prompt, fonte ou metadado.

### KL-16 — Implementar auditoria, observabilidade, backups e hardening de segurança

- **Tipo:** Tarefa
- **Prioridade:** High
- **Dependências:** KL-02
- **Requisitos:** RF-080 a RF-082 e requisitos não funcionais

**Objetivo:** tornar ações críticas investigáveis e a operação mensurável e recuperável.

**Entregas:** auditoria com antes/depois e filtros, logs estruturados, request ID, Sentry, métricas Prometheus, painéis Grafana, Loki, Uptime Kuma, rate limiting, CSP, headers, varreduras, backups e testes de restauração.

**Critérios de aceite:**

- todos os eventos RF-080 registram ator, ação, recurso, resultado e contexto permitido;
- registros de auditoria não podem ser alterados por fluxos comuns da aplicação;
- logs e erros não expõem senha, token, chave de IA ou Base64;
- alertas cobrem indisponibilidade, filas presas, falha de publicação e uso anormal;
- restauração testada recupera PostgreSQL, inclusive anexos Base64 e vetores;
- metas de desempenho e disponibilidade possuem métricas e painéis correspondentes.

### KL-17 — Implantar homologação/produção e executar validação de lançamento

- **Tipo:** Tarefa
- **Prioridade:** High
- **Dependências:** KL-08, KL-10, KL-11, KL-12, KL-13, KL-15, KL-16

**Objetivo:** disponibilizar a versão completa com implantação, migração e rollback controlados.

**Entregas:** imagens Docker, Traefik, Dokploy, ambientes, GitHub Actions, registro de imagens, migrações, smoke tests, aprovação manual de produção, rollback, testes E2E, carga, acessibilidade e runbooks.

**Critérios de aceite:**

- o pipeline promove o mesmo artefato de homologação para produção;
- migração possui verificação prévia e procedimento documentado de recuperação;
- health checks impedem considerar saudável um serviço sem dependências essenciais;
- smoke tests validam login, página pública, busca, chamado e assistente;
- rollback é ensaiado e os runbooks cobrem deploy, restore, filas e incidentes;
- os 30 critérios de aceite da especificação são demonstrados em homologação.

## 6. Fluxos críticos

### Publicação

Rascunho sanitizado → revisão → aprovação → transação de versão/publicação → invalidação de cache → evento de publicação → job de indexação → ativação atômica dos chunks → notificação/auditoria.

### Movimentação da árvore

Validar permissão e revisão → bloquear nó/subárvore → validar ciclo, profundidade e slug → recalcular caminhos → registrar redirecionamentos → invalidar caches e índices → confirmar transação → auditar.

### Autorização

Validar sessão → validar permissão global → carregar ACL explícita e ancestral até quebra de herança → agregar grupos e papéis → aplicar precedência → devolver decisão e rastreio → armazenar cache curto e invalidável.

### Assistente de IA

Validar acesso e limite → gerar embedding → buscar candidatos ativos → filtrar ACL no banco → montar contexto → consultar adaptador LLM → persistir resposta e fontes permitidas → registrar uso sem conteúdo sensível em logs.

### Chamados

Validar formulário → persistir chamado → processar anexos em worker → emitir notificação → ingressar participantes na room autorizada → persistir mensagens antes da entrega → atualizar leitura/estado → auditar transições.

## 7. Estratégia de testes e definição de pronto

Cada ticket funcional inclui testes unitários, integração e E2E proporcionais. A definição global de pronto exige:

- lint, tipos, testes e build aprovados;
- migrações testadas em banco vazio e atualização suportada;
- OpenAPI e contratos atualizados;
- autorização testada para permitido, negado, herdado e conteúdo inexistente;
- logs, métricas e auditoria sem dados sensíveis;
- fluxo principal acessível por teclado e com foco visível;
- documentação operacional e de usuário atualizada;
- critérios de aceite reproduzíveis em homologação.

Suítes obrigatórias:

- **Unitários:** slug, ciclo, ACL, estado editorial, sanitização, sessão, limites e idempotência.
- **Integração:** Prisma/PostgreSQL, Redis, BullMQ, pgvector, Socket.IO e adaptadores de IA.
- **E2E:** autenticação, usuários, árvore, editor, publicação, portal, busca, chamados, notificações e RAG.
- **Segurança:** XSS, CSRF, sessão, enumeração de conta, escalada de privilégio, busca e RAG sem vazamento.
- **Operação:** repetição de job, publicação falha, backup/restore, deploy e rollback.
- **Qualidade:** responsividade, acessibilidade, smoke e carga.

Metas iniciais: árvore administrativa até 2 s, página em cache até 1 s, pesquisa até 500 ms, autosave até 1 s, notificação WebSocket até 2 s e disponibilidade mensal de 99,5%.

## 8. Rastreabilidade dos requisitos

| Requisitos | Ticket responsável |
|---|---|
| RF-001–RF-006 | KL-10 |
| RF-007–RF-013 | KL-05 |
| RF-014–RF-020 | KL-06 |
| RF-021–RF-025 | KL-07 |
| RF-026–RF-034 | KL-08 |
| RF-035–RF-036 | KL-04 |
| RF-037–RF-040 | KL-09 |
| RF-041 | KL-04 |
| RF-042–RF-043 | KL-03, KL-04 |
| RF-044 | KL-13 |
| RF-045–RF-047 | KL-03, KL-04 |
| RF-048–RF-059 | KL-12 |
| RF-060–RF-063 | KL-13 |
| RF-064–RF-070 | KL-15 |
| RF-071–RF-073 | KL-14 |
| RF-074–RF-076 | KL-15 |
| RF-077–RF-079 | KL-11 |
| RF-080–RF-082 | KL-16 |
| Segurança, performance, backup, observabilidade e acessibilidade | KL-01, KL-02, KL-16, KL-17 |

## 9. Metadados e dependências no Jira

Todos os itens serão filhos de `DEV-4`, atribuídos a Guilherme Rabelo Machado e classificados com `biblioteca-conhecimento`, `roadmap-v1` e `onda-N`. As relações `Blocks` serão criadas apenas para dependências declaradas neste documento.

| ID local | Chave Jira | Link |
|---|---|---|
| KL-01 | DEV-23 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-23) |
| KL-02 | DEV-24 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-24) |
| KL-03 | DEV-25 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-25) |
| KL-04 | DEV-26 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-26) |
| KL-05 | DEV-27 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-27) |
| KL-06 | DEV-28 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-28) |
| KL-07 | DEV-29 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-29) |
| KL-08 | DEV-30 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-30) |
| KL-09 | DEV-31 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-31) |
| KL-10 | DEV-32 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-32) |
| KL-11 | DEV-33 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-33) |
| KL-12 | DEV-34 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-34) |
| KL-13 | DEV-35 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-35) |
| KL-14 | DEV-36 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-36) |
| KL-15 | DEV-37 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-37) |
| KL-16 | DEV-38 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-38) |
| KL-17 | DEV-39 | [Abrir](https://guirmdev.atlassian.net/browse/DEV-39) |

Em caso de falha parcial durante a criação, os itens concluídos serão preservados, o estado real será consultado e somente itens ausentes serão retomados. Nenhum ticket será excluído automaticamente.
