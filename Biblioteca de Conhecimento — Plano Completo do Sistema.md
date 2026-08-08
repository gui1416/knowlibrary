# Biblioteca de Conhecimento — Plano Completo do Sistema

## 1. Visão geral

A Biblioteca de Conhecimento será uma plataforma web para criação, organização, publicação e consulta de documentações em formato HTML.

O sistema terá:

- Portal público;
- Área autenticada;
- Painel administrativo;
- Árvore hierárquica de pastas e páginas;
- Editor de arquivos HTML;
- Rotas dinâmicas;
- Controle de publicação;
- Controle de acesso por usuários, papéis e grupos;
- ACL hierárquica semelhante ao Windows Server;
- Pesquisa global;
- Assistente de inteligência artificial;
- Central de chamados;
- Chat entre usuários e administradores;
- Notificações em tempo real;
- Gestão avançada de usuários;
- Auditoria;
- Agendamento de publicação;
- Flags operacionais para páginas.

Cada página da biblioteca deverá possuir obrigatoriamente um conteúdo HTML associado.

A estrutura hierárquica determinará a rota da página.

Exemplo:

```text
TypeScript
├── Introdução
├── Tipos
└── Interfaces
    └── Herança
```

Rotas:

```text
/conhecimento/typescript
/conhecimento/typescript/introducao
/conhecimento/typescript/tipos
/conhecimento/typescript/interfaces
/conhecimento/typescript/interfaces/heranca
```

---

# 2. Stack tecnológica

## 2.1 Frontend

```text
Angular
TypeScript
Angular Material
Angular CDK
Tailwind CSS
RxJS
Monaco Editor
DOMPurify
Socket.IO Client
```

### Responsabilidades do frontend

- Portal da biblioteca;
- Login;
- Painel administrativo;
- Árvore hierárquica;
- Drag and drop;
- Editor HTML;
- Preview isolado;
- Central de chamados;
- Chat em tempo real;
- Central de notificações;
- Chat com inteligência artificial;
- Gestão de usuários;
- Configuração de permissões;
- Visualização de auditorias.

## 2.2 Backend

```text
Node.js
TypeScript
NestJS
Prisma ORM
API REST
WebSocket com Socket.IO
```

### Responsabilidades do backend

- Autenticação;
- Autorização;
- Gestão de sessões;
- RBAC;
- ACL;
- Gerenciamento da árvore;
- Gerenciamento de páginas;
- Salvamento de HTML;
- Versionamento;
- Publicação;
- Chamados;
- Mensagens;
- Notificações;
- Presença de usuários;
- Integração com LLM;
- RAG;
- Agendamentos;
- Auditoria;
- Filas de processamento.

## 2.3 Banco de dados

```text
PostgreSQL
pgvector
```

O PostgreSQL armazenará:

- Usuários;
- Sessões;
- Papéis;
- Grupos;
- Permissões;
- Árvore;
- Conteúdos HTML;
- Rascunhos;
- Versões;
- Publicações;
- ACLs;
- Chamados;
- Mensagens;
- Imagens em Base64;
- Notificações;
- Configurações de IA;
- Embeddings;
- Auditorias;
- Agendamentos.

O `pgvector` será utilizado para pesquisa semântica e recuperação de contexto para o assistente de IA.

## 2.4 Redis

```text
Redis
BullMQ
```

O Redis será utilizado para:

- Filas;
- Cache;
- Presença online;
- Controle de conexões WebSocket;
- Pub/Sub;
- Locks temporários;
- Rate limiting;
- Sessões, caso necessário;
- Cache de permissões;
- Cache de resultados da IA.

O Redis não será utilizado como armazenamento permanente.

## 2.5 Infraestrutura

```text
Docker
Docker Compose
Traefik ou Nginx
Dokploy
GitHub Actions
```

## 2.6 Componentes removidos do escopo

Não serão utilizados neste momento:

```text
S3
MinIO
Buckets
CDN própria
Storage externo
Microsserviços
Kafka
RabbitMQ
Kubernetes
```

---

# 3. Arquitetura geral

```text
Usuário
   │
   ▼
Angular
   │
   ├── API REST
   └── WebSocket
          │
          ▼
       NestJS
          │
          ├── PostgreSQL + pgvector
          ├── Redis
          ├── BullMQ Workers
          └── Provedores de LLM
```

O sistema será inicialmente desenvolvido como um monólito modular.

Isso significa que haverá uma única API NestJS, mas internamente organizada em módulos independentes.

---

# 4. Estrutura do projeto

```text
knowledge-library/
├── apps/
│   ├── web/
│   ├── api/
│   └── worker/
├── packages/
│   ├── contracts/
│   ├── shared-types/
│   ├── validation/
│   ├── eslint-config/
│   └── typescript-config/
├── infrastructure/
│   ├── docker/
│   ├── proxy/
│   └── scripts/
├── docs/
│   ├── architecture/
│   ├── requirements/
│   ├── permissions/
│   ├── database/
│   ├── api/
│   └── deployment/
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

Gerenciamento:

```text
pnpm
Nx
```

---

# 5. Módulos do backend

```text
src/modules/
├── auth/
├── sessions/
├── users/
├── roles/
├── groups/
├── permissions/
├── access-control/
├── presence/
├── knowledge-tree/
├── pages/
├── html-content/
├── drafts/
├── publishing/
├── scheduling/
├── versions/
├── redirects/
├── page-flags/
├── search/
├── tickets/
├── ticket-messages/
├── notifications/
├── ai-assistant/
├── llm-providers/
├── embeddings/
├── audit/
├── jobs/
└── settings/
```

---

# 6. Portal da biblioteca

## RF-001 — Página inicial

A home page deverá apresentar:

- Nome da biblioteca;
- Identidade visual;
- Barra de pesquisa;
- Atalho `Ctrl + K`;
- Atalho `Ctrl + I`;
- Categorias principais;
- Conteúdos recentes;
- Conteúdos em destaque;
- Páginas mais acessadas;
- Comunicados;
- Páginas com lançamento programado.

## RF-002 — Navegação

O portal deverá possuir:

- Menu lateral;
- Árvore de conteúdo autorizada;
- Breadcrumb;
- Pesquisa;
- Histórico local;
- Links internos;
- Navegação por teclado.

## RF-003 — Renderização de HTML

Cada página deverá renderizar seu HTML dentro do layout da plataforma.

O HTML armazenado deverá representar preferencialmente apenas o conteúdo central:

```html
<article>
  <h1>Interfaces em TypeScript</h1>
  <p>Conteúdo da documentação.</p>
</article>
```

O sistema fornecerá:

- Cabeçalho;
- Menu;
- Breadcrumb;
- Pesquisa;
- Rodapé;
- Botões de ajuda;
- Assistente de IA.

---

# 7. Tipos de visibilidade

## RF-004 — Página pública

Uma página pública:

- Pode ser acessada sem autenticação;
- Aparece na pesquisa;
- Aparece no `Ctrl + K`;
- Pode aparecer na árvore pública;
- Pode aparecer na home;
- Pode ser acessada por URL direta.

## RF-005 — Página privada

Uma página privada:

- Exige autenticação;
- Exige autorização;
- Só aparece para usuários autorizados;
- Pode receber permissões por usuário;
- Pode receber permissões por papel;
- Pode receber permissões por grupo;
- Pode herdar permissões da pasta pai.

## RF-006 — Página oculta

Uma página oculta ou não listada:

- Não aparece na pesquisa;
- Não aparece no `Ctrl + K`;
- Não aparece na árvore pública;
- Não aparece no sitemap;
- Pode ser acessada por link aleatório;
- Não exige autenticação por padrão;
- Mantém o link mesmo que seja movida na árvore.

Exemplo:

```text
/s/7kxN3mP8qW2b
```

---

# 8. Árvore hierárquica

## RF-007 — Tipos de nó

A árvore possuirá:

```text
FOLDER
PAGE
```

Uma pasta poderá:

- Ser apenas organizacional;
- Possuir uma página HTML própria;
- Possuir páginas filhas;
- Possuir subpastas.

Uma página deverá possuir HTML.

## RF-008 — Operações da árvore

O administrador poderá:

- Criar pasta;
- Criar página;
- Criar subpasta;
- Renomear;
- Duplicar;
- Mover;
- Reordenar;
- Arquivar;
- Excluir;
- Restaurar;
- Copiar link;
- Alterar visibilidade;
- Configurar permissões;
- Abrir no editor;
- Visualizar a versão publicada.

## RF-009 — Drag and drop

O administrador poderá arrastar:

- Uma página para outra pasta;
- Uma pasta para outra pasta;
- Uma subárvore inteira;
- Um item para alterar sua ordem.

Ao mover uma página:

```text
Antes:
/programacao/interfaces

Depois:
/typescript/interfaces
```

## RF-010 — Regras de movimentação

O backend deverá impedir:

- Ciclos;
- Pasta dentro dela mesma;
- Pasta dentro de descendente;
- Slugs duplicados;
- Profundidade acima do limite;
- Movimentação sem permissão;
- Movimentação para área não autorizada.

## RF-011 — Atualização de descendentes

Ao mover uma pasta, todos os caminhos descendentes deverão ser recalculados.

A operação deverá ocorrer dentro de uma transação.

## RF-012 — Histórico de rotas

Rotas anteriores deverão ser armazenadas.

```text
/programacao/interfaces
→
/typescript/interfaces
```

O sistema deverá redirecionar a rota antiga para a nova usando `301` ou `308`.

## RF-013 — Slugs

Os slugs deverão:

- Ser sugeridos automaticamente;
- Poder ser editados;
- Ser únicos dentro do mesmo pai;
- Ser normalizados;
- Bloquear palavras reservadas.

---

# 9. Editor de páginas HTML

## RF-014 — Editor

O sistema utilizará Monaco Editor.

Recursos:

- Destaque de sintaxe;
- Numeração de linhas;
- Autocomplete;
- Fechamento de tags;
- Busca;
- Substituição;
- Formatação;
- Indicação de erro;
- Tema claro e escuro.

## RF-015 — Modos do editor

```text
Código
Preview
Dividido
```

## RF-016 — Preview

O preview deverá utilizar `iframe` com sandbox.

O conteúdo não deverá ter acesso:

- Aos cookies;
- Ao local storage;
- Ao painel administrativo;
- À navegação principal;
- A scripts não autorizados.

## RF-017 — Importação de HTML

O administrador poderá importar:

```text
.html
.htm
```

O sistema deverá:

- Validar extensão;
- Validar MIME type;
- Validar tamanho;
- Extrair o conteúdo do `body`;
- Sanitizar;
- Exibir preview;
- Salvar como rascunho.

## RF-018 — Exportação

O administrador poderá exportar uma versão como arquivo HTML.

## RF-019 — Sanitização

Deverão ser bloqueados:

```text
script
object
embed
base
meta
event handlers
javascript:
iframes não autorizados
CSS externo arbitrário
```

## RF-020 — Autosave

O editor deverá salvar automaticamente como rascunho.

O autosave:

- Não publica;
- Utiliza debounce;
- Exibe estado;
- Possui recuperação local temporária;
- Usa controle de versão;
- Não sobrescreve alterações concorrentes.

Estados:

```text
Salvo
Salvando
Alterações pendentes
Erro ao salvar
Conflito de versão
```

---

# 10. Publicação e versionamento

## RF-021 — Estados editoriais

```text
DRAFT
IN_REVIEW
APPROVED
SCHEDULED
PUBLISHED
UNPUBLISHED
ARCHIVED
```

## RF-022 — Separação entre rascunho e publicação

Alterações em rascunho não poderão modificar imediatamente o conteúdo publicado.

## RF-023 — Fluxo controlado

Fluxo padrão:

```text
Editor cria
→ Revisor analisa
→ Publicador aprova
→ Sistema publica
```

O fluxo poderá ser simplificado de acordo com as permissões do usuário.

## RF-024 — Versionamento

Cada publicação criará uma versão imutável contendo:

- HTML;
- Texto sanitizado;
- Autor;
- Data;
- Número;
- Hash;
- Resumo da alteração;
- Estado.

## RF-025 — Comparação

O administrador poderá:

- Comparar versões;
- Ver linhas alteradas;
- Restaurar versão;
- Republicar versão anterior.

## RF-026 — Agendamento de publicação

O administrador poderá definir:

```text
Data de publicação
Horário de publicação
Fuso horário
```

Exemplo:

```text
Publicar em 15 de agosto de 2026 às 09:00
```

Um job BullMQ executará a publicação.

## RF-027 — Falha de publicação

Se a publicação agendada falhar:

- A página permanecerá não publicada;
- O sistema registrará o erro;
- Administradores serão notificados;
- O job poderá ser repetido;
- A auditoria registrará cada tentativa.

## RF-028 — Despublicação agendada

Opcionalmente, uma página poderá possuir data de retirada do ar.

---

# 11. Flags operacionais de páginas

## RF-029 — Flags

Uma página poderá receber flags como:

```text
IN_DEVELOPMENT
COMING_SOON
MAINTENANCE
DEPRECATED
UPDATED
NEW
BETA
TEMPORARILY_UNAVAILABLE
```

## RF-030 — Exibição das flags

Exemplos:

```text
Em desenvolvimento
Em manutenção
Disponível em breve
Novo
Atualizado
Beta
Conteúdo descontinuado
Temporariamente indisponível
```

## RF-031 — Comportamento das flags

Cada flag poderá definir:

- Ícone;
- Nome;
- Descrição;
- Prioridade;
- Cor visual;
- Data inicial;
- Data final;
- Mensagem personalizada;
- Se bloqueia o acesso;
- Se permite preview;
- Se aparece na pesquisa;
- Se aparece no menu.

## RF-032 — Página em manutenção

Uma página em manutenção poderá:

- Permanecer visível;
- Exibir aviso;
- Bloquear o conteúdo;
- Permitir acesso somente a administradores;
- Informar previsão de retorno.

## RF-033 — Página em desenvolvimento

Uma página em desenvolvimento poderá:

- Ser visível apenas a administradores;
- Ser liberada para usuários beta;
- Exibir data de lançamento;
- Aceitar inscrição para notificação.

## RF-034 — Lançamento programado

Uma página poderá aparecer como:

```text
Disponível em 20 de agosto de 2026
```

Antes da publicação, ela poderá apresentar uma tela de lançamento sem exibir o HTML.

---

# 12. Controle de acesso

## RF-035 — RBAC

O sistema deverá permitir criar papéis.

Exemplos:

```text
Superadministrador
Administrador
Editor
Revisor
Publicador
Suporte
Leitor
```

## RF-036 — Permissões globais

Exemplos:

```text
admin.access
user.create
user.read
user.update
user.disable
user.reset_password
user.manage_flags
role.create
role.update
role.assign
group.create
group.update
page.create
page.read
page.update
page.move
page.publish
page.schedule
page.archive
page.manage_access
ticket.read
ticket.reply
ticket.assign
ticket.close
ai.configure
audit.read
```

## RF-037 — ACL por nó

Cada página ou pasta poderá possuir permissões para:

```text
USER
ROLE
GROUP
```

Efeitos:

```text
ALLOW
DENY
```

Permissões:

```text
READ
CREATE_CHILD
UPDATE
DELETE
MOVE
PUBLISH
SCHEDULE
MANAGE_ACCESS
FULL_CONTROL
```

## RF-038 — Herança

As permissões poderão ser herdadas do pai.

O administrador poderá:

- Visualizar permissões herdadas;
- Adicionar permissões explícitas;
- Interromper herança;
- Converter heranças em permissões explícitas;
- Restaurar herança;
- Propagar alterações.

## RF-039 — Negação explícita

Uma negação explícita deverá possuir prioridade sobre permissões herdadas.

## RF-040 — Permissões efetivas

O administrador poderá selecionar um usuário e consultar:

```text
Permissão: READ
Resultado: permitido
Origem: grupo Equipe de TI
Herdado de: /infraestrutura
```

---

# 13. Gestão completa de usuários

## RF-041 — Cadastro

O administrador poderá:

- Criar usuário;
- Editar usuário;
- Desativar;
- Reativar;
- Excluir logicamente;
- Atribuir papéis;
- Adicionar a grupos;
- Definir flags;
- Revogar sessões;
- Consultar auditoria.

## RF-042 — Reset de senha

O administrador poderá:

- Gerar link de redefinição;
- Definir senha temporária;
- Forçar alteração no próximo login;
- Invalidar sessões existentes;
- Registrar a ação em auditoria.

O administrador não deverá visualizar a senha atual.

## RF-043 — Status da conta

```text
INVITED
ACTIVE
DISABLED
LOCKED
PASSWORD_RESET_REQUIRED
DELETED
```

## RF-044 — Presença online

O sistema deverá indicar:

```text
Online
Ausente
Offline
```

A presença será calculada por:

- Conexão WebSocket;
- Heartbeat;
- Última atividade;
- Expiração no Redis.

O PostgreSQL armazenará somente:

```text
lastSeenAt
lastLoginAt
```

O estado online atual ficará no Redis.

## RF-045 — Informações da sessão

O administrador poderá consultar:

- Último login;
- Última atividade;
- Quantidade de sessões;
- Navegador;
- Sistema operacional;
- IP aproximado;
- Data de criação da sessão.

## RF-046 — Flags de usuário

Flags possíveis:

```text
BETA_ACCESS
CAN_VIEW_DEVELOPMENT
CAN_ACCESS_MAINTENANCE
REQUIRES_PASSWORD_CHANGE
SUPPORT_AGENT
CONTENT_REVIEWER
AI_ACCESS
SUSPICIOUS_ACTIVITY
```

As flags não substituirão papéis e permissões. Serão utilizadas para comportamentos específicos e temporários.

## RF-047 — Bloqueio automático

O sistema poderá bloquear uma conta após várias tentativas de login inválidas.

---

# 14. Central de chamados

## RF-048 — Tipos de chamado

```text
BUG
FEEDBACK
SUGGESTION
QUESTION
ACCESS_PROBLEM
OTHER
```

## RF-049 — Formulário

O chamado deverá possuir:

- Assunto;
- Descrição;
- Tipo;
- Página relacionada;
- Rota atual;
- Imagem opcional;
- Dados técnicos;
- Usuário;
- Data.

## RF-050 — Dados automáticos

O sistema poderá capturar:

- URL;
- ID da página;
- Navegador;
- Sistema operacional;
- Resolução;
- Versão da aplicação;
- Data e horário.

## RF-051 — Estados

```text
OPEN
IN_PROGRESS
WAITING_USER
WAITING_ADMIN
RESOLVED
CLOSED
CANCELLED
```

## RF-052 — Prioridade

```text
LOW
MEDIUM
HIGH
CRITICAL
```

## RF-053 — Responsável

O chamado poderá ser:

- Não atribuído;
- Assumido por um administrador;
- Atribuído manualmente;
- Transferido para outro administrador.

## RF-054 — Chat do chamado

Usuários e administradores poderão:

- Enviar mensagens;
- Receber mensagens em tempo real;
- Anexar imagens;
- Visualizar leitura;
- Alterar status;
- Marcar como resolvido;
- Fechar;
- Reabrir, quando permitido.

---

# 15. Imagens dos chamados

## RF-055 — Armazenamento no PostgreSQL

As imagens serão armazenadas em Base64 diretamente no banco.

Estrutura:

```text
TicketAttachment
- id
- ticketId
- messageId
- fileName
- mimeType
- base64Content
- originalSize
- storedSize
- width
- height
- checksum
- uploadedById
- createdAt
```

## RF-056 — Formatos permitidos

```text
image/png
image/jpeg
image/webp
```

SVG deverá permanecer bloqueado inicialmente.

## RF-057 — Limites

Configuração inicial:

```text
Máximo por imagem: 2 MB antes da conversão
Máximo por mensagem: 3 imagens
Máximo por chamado: 10 imagens
```

## RF-058 — Processamento

Antes do armazenamento, o backend deverá:

- Validar MIME type;
- Validar assinatura binária;
- Remover metadados EXIF;
- Redimensionar imagens grandes;
- Comprimir;
- Calcular checksum;
- Converter para Base64.

Esse processamento poderá ser executado por um worker BullMQ.

## RF-059 — Renderização

O backend poderá devolver:

```text
data:image/png;base64,CONTEUDO
```

Alternativamente, poderá disponibilizar um endpoint autenticado que leia o Base64 e devolva os bytes da imagem.

O endpoint autenticado é preferível porque permite:

- Validar permissões;
- Controlar cache;
- Evitar JSON muito grande;
- Não repetir a imagem inteira em consultas de mensagens.

Exemplo:

```text
GET /ticket-attachments/:id/content
```

---

# 16. Notificações

## RF-060 — Notificações em tempo real

Administradores deverão ser notificados quando:

- Um chamado for aberto;
- Uma mensagem for enviada;
- Um chamado for reaberto;
- Um chamado crítico for criado;
- Uma publicação falhar;
- Uma página solicitar revisão;
- Um usuário for bloqueado.

## RF-061 — Central de notificações

A interface deverá possuir:

```text
Sino de notificações
Contador de não lidas
Lista de notificações
Ação para marcar como lida
Ação para marcar todas como lidas
```

## RF-062 — Persistência

As notificações serão salvas no PostgreSQL.

O Redis e o WebSocket serão utilizados somente para entrega em tempo real.

## RF-063 — Destinatários

Uma notificação poderá ser destinada a:

- Um usuário;
- Um papel;
- Um grupo;
- Todos os administradores;
- Responsável pelo chamado.

---

# 17. Assistente de inteligência artificial

## RF-064 — Abertura com Ctrl + I

O atalho `Ctrl + I` abrirá o assistente de IA.

Como alguns navegadores podem interceptar esse comando, o sistema também deverá oferecer um botão visual.

## RF-065 — Modos de consulta

O assistente terá dois modos principais.

### Página atual

Utiliza prioritariamente:

- Conteúdo da página;
- Páginas filhas;
- Páginas relacionadas;
- Contexto hierárquico.

### Toda a biblioteca

Pesquisa conteúdos relevantes em toda a documentação que o usuário possa acessar.

## RF-066 — Consulta por tema

Exemplo:

```text
Explique a diferença entre interface e type no TypeScript.
```

O sistema localizará páginas relevantes e fornecerá contexto para o modelo.

## RF-067 — Consulta contextual

Exemplo:

```text
Com base nesta página, explique a herança de interfaces.
```

O conteúdo da página atual deverá receber prioridade.

## RF-068 — RAG

Fluxo:

```text
Pergunta do usuário
→ Verificação de permissão
→ Geração do embedding
→ Busca semântica no pgvector
→ Filtro de páginas autorizadas
→ Montagem do contexto
→ Envio ao modelo
→ Resposta
→ Referências utilizadas
```

## RF-069 — Segurança do RAG

O modelo nunca poderá receber conteúdo de páginas que o usuário não possa acessar.

A autorização deverá acontecer antes da montagem do contexto.

## RF-070 — Fontes

A resposta deverá apresentar referências.

Exemplo:

```text
Fontes consultadas:
- TypeScript › Interfaces
- TypeScript › Tipos
```

## RF-071 — Configuração da IA

O administrador poderá definir:

- Provedor;
- URL da API;
- Modelo;
- Chave;
- Temperatura;
- Limite de tokens;
- Prompt do sistema;
- Quantidade de trechos;
- Tamanho dos trechos;
- Timeout;
- Limite de uso;
- Modelo de embeddings.

## RF-072 — Provedores

A arquitetura deverá aceitar diferentes provedores por adaptadores.

```ts
interface LlmProvider {
  chat(request: ChatRequest): Promise<ChatResponse>;
}

interface EmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
}
```

## RF-073 — Chaves

Chaves de API deverão:

- Ser criptografadas no banco ou mantidas como secrets;
- Nunca ser enviadas ao frontend;
- Nunca aparecer integralmente na interface;
- Ser protegidas por permissão administrativa.

## RF-074 — Indexação

Ao publicar uma página:

1. O HTML será convertido para texto;
2. O texto será dividido em trechos;
3. Os embeddings serão gerados;
4. Os vetores serão salvos no PostgreSQL;
5. A versão anterior do índice será substituída.

A tarefa será executada por BullMQ.

## RF-075 — Histórico do chat

O sistema poderá armazenar:

- Conversas;
- Mensagens;
- Página de origem;
- Fontes utilizadas;
- Modelo utilizado;
- Data;
- Tokens estimados.

O usuário poderá iniciar nova conversa ou apagar seu histórico.

## RF-076 — Limites

O administrador poderá definir:

- Perguntas por minuto;
- Perguntas por dia;
- Limite por usuário;
- Limite por papel;
- Tamanho máximo da pergunta;
- Tempo máximo de resposta.

---

# 18. Pesquisa com Ctrl + K

## RF-077 — Pesquisa autorizada

O sistema deverá pesquisar:

- Título;
- Caminho;
- Conteúdo;
- Tags;
- Resumo;
- Categoria.

Somente páginas autorizadas deverão ser retornadas.

## RF-078 — Conteúdo oculto

Páginas ocultas não aparecerão no `Ctrl + K`.

Administradores poderão encontrá-las pela busca administrativa.

## RF-079 — Segurança

A filtragem acontecerá no backend.

O frontend nunca receberá páginas não autorizadas para filtrar localmente.

---

# 19. Auditoria

## RF-080 — Eventos auditáveis

O sistema deverá registrar:

- Login;
- Falha de login;
- Logout;
- Reset de senha;
- Criação de usuário;
- Alteração de usuário;
- Atribuição de papel;
- Alteração de flag;
- Criação de pasta;
- Criação de página;
- Alteração de HTML;
- Movimentação;
- Alteração de slug;
- Alteração de ACL;
- Publicação;
- Agendamento;
- Falha de publicação;
- Abertura de chamado;
- Alteração de status;
- Encerramento de chamado;
- Alteração da configuração de IA.

## RF-081 — Dados da auditoria

```text
Usuário responsável
Ação
Recurso
Data
Resultado
IP
User-Agent
Request ID
Valores anteriores
Valores posteriores
Metadados
```

## RF-082 — Consulta

Filtros:

- Usuário;
- Ação;
- Recurso;
- Página;
- Chamado;
- Período;
- Resultado;
- IP.

---

# 20. Principais entidades

```text
User
UserSession
UserFlag
Role
Permission
UserRole
RolePermission
Group
GroupMember
KnowledgeNode
PageDraft
PageVersion
PublishedPage
PageFlag
AccessControlEntry
RouteRedirect
Ticket
TicketMessage
TicketAttachment
Notification
AiConfiguration
AiConversation
AiMessage
DocumentChunk
ScheduledPublication
AuditLog
SystemSetting
```

---

# 21. Filas BullMQ

Filas recomendadas:

```text
publication
scheduled-publication
html-processing
image-processing
embedding-generation
search-indexing
notifications
audit-processing
cleanup
```

## Jobs

### `publish-page`

- Valida aprovação;
- Cria versão;
- Atualiza publicação;
- Invalida cache;
- Agenda indexação;
- Gera auditoria.

### `process-ticket-image`

- Valida imagem;
- Remove metadados;
- Redimensiona;
- Comprime;
- Converte para Base64;
- Persiste no PostgreSQL.

### `generate-page-embeddings`

- Obtém a versão publicada;
- Converte para texto;
- Divide em chunks;
- Gera vetores;
- Salva no pgvector.

### `send-notification`

- Salva notificação;
- Identifica usuários;
- Publica evento no Redis;
- Envia por WebSocket.

### `scheduled-publication`

- Localiza publicações vencidas;
- Bloqueia execução duplicada;
- Publica;
- Registra resultado;
- Notifica administradores.

---

# 22. Requisitos não funcionais

## Segurança

- Argon2id para senhas;
- Cookies `HttpOnly`, `Secure` e `SameSite`;
- Proteção CSRF;
- CSP;
- Sanitização de HTML;
- Rate limiting;
- Validação no backend;
- Verificação de ACL em todas as rotas;
- Criptografia de segredos;
- Auditoria de ações críticas.

## Performance

Metas iniciais:

```text
Árvore administrativa: até 2 segundos
Página em cache: até 1 segundo
Pesquisa: até 500 ms
Autosave: até 1 segundo
Notificação WebSocket: até 2 segundos
```

## Disponibilidade

Meta inicial:

```text
99,5% mensal
```

## Backup

- Backup diário do PostgreSQL;
- Retenção semanal;
- Retenção mensal;
- Testes de restauração;
- Inclusão das imagens Base64 no backup;
- Monitoramento do tamanho do banco.

## Observabilidade

```text
Logs estruturados
Health checks
Métricas
Sentry
Prometheus
Grafana
Loki
Uptime Kuma
```

## Acessibilidade

- Navegação por teclado;
- Foco visível;
- Contraste;
- Leitores de tela;
- Labels;
- Atalhos configuráveis.

---

# 23. Implantação

## Ambientes

```text
Desenvolvimento
Homologação
Produção
```

## Containers

```text
Angular
NestJS API
BullMQ Worker
PostgreSQL
Redis
Traefik ou Nginx
```

## Estrutura

```text
Internet
   ↓
Cloudflare
   ↓
Traefik
   ├── Angular
   └── NestJS
          ├── PostgreSQL
          ├── Redis
          └── Workers BullMQ
```

## Deploy

Plataforma recomendada:

```text
Dokploy
```

## CI/CD

```text
1. Instalar dependências
2. Executar lint
3. Executar testes
4. Validar build
5. Validar migrações
6. Criar imagens Docker
7. Publicar imagens
8. Implantar em homologação
9. Executar smoke tests
10. Aprovar produção
11. Executar migrações
12. Implantar
13. Validar health checks
```

---

# 24. Fases de desenvolvimento

## Fase 0 — Definição

- Escopo;
- Fluxos;
- Wireframes;
- Modelo de permissões;
- Modelo de publicação;
- Política de HTML;
- Modelo do banco;
- Arquitetura.

## Fase 1 — Fundação

- Monorepositório;
- Angular;
- NestJS;
- PostgreSQL;
- Redis;
- BullMQ;
- Docker;
- Autenticação;
- OpenAPI;
- CI básico.

## Fase 2 — Usuários e RBAC

- Usuários;
- Papéis;
- Permissões;
- Grupos;
- Sessões;
- Reset de senha;
- Flags;
- Presença online.

## Fase 3 — Árvore

- Pastas;
- Páginas;
- Drag and drop;
- Slugs;
- Rotas;
- Redirecionamentos;
- Validação de ciclos.

## Fase 4 — HTML

- Monaco;
- Preview;
- Importação;
- Exportação;
- Sanitização;
- Autosave;
- Concorrência.

## Fase 5 — Publicação

- Rascunhos;
- Revisão;
- Aprovação;
- Publicação;
- Versionamento;
- Agendamento;
- Flags de páginas.

## Fase 6 — ACL

- ACL por usuário;
- ACL por papel;
- ACL por grupo;
- Herança;
- Negação;
- Permissões efetivas.

## Fase 7 — Portal

- Home;
- Navegação;
- Breadcrumb;
- Páginas públicas;
- Páginas privadas;
- Páginas ocultas;
- Pesquisa `Ctrl + K`.

## Fase 8 — Chamados

- Abertura;
- Chat;
- Imagens Base64;
- Status;
- Prioridades;
- Responsáveis;
- Notificações.

## Fase 9 — Inteligência artificial

- Configuração de LLM;
- pgvector;
- Embeddings;
- RAG;
- Chat `Ctrl + I`;
- Fontes;
- Histórico;
- Limites de uso.

## Fase 10 — Auditoria e observabilidade

- Logs;
- Dashboard;
- Métricas;
- Alertas;
- Auditoria completa.

## Fase 11 — Produção

- Homologação;
- Segurança;
- Backups;
- Testes de carga;
- Documentação;
- Deploy.

---

# 25. MVP recomendado

O MVP deverá incluir:

- Login;
- Usuários;
- Reset de senha;
- Papéis;
- Permissões;
- Flags básicas de usuários;
- Presença online;
- Árvore;
- Drag and drop;
- Editor HTML;
- Preview;
- Autosave;
- Versionamento;
- Publicação;
- Agendamento;
- Flags de páginas;
- Páginas públicas;
- Páginas privadas;
- Páginas ocultas;
- ACL por usuário e papel;
- Herança simples;
- Pesquisa `Ctrl + K`;
- Chamados;
- Chat;
- Imagens Base64;
- Notificações;
- Assistente `Ctrl + I`;
- RAG com pgvector;
- Configuração de LLM;
- Auditoria;
- Redis;
- BullMQ;
- Docker;
- Deploy em homologação.

---

# 26. Critérios de aceite

O sistema será considerado funcional quando:

1. O administrador puder criar pastas e páginas;
2. Toda página possuir HTML;
3. O HTML puder ser editado;
4. O rascunho for salvo automaticamente;
5. O conteúdo puder ser publicado ou agendado;
6. A rota refletir a árvore;
7. O drag and drop atualizar as rotas;
8. Rotas antigas redirecionarem;
9. Páginas públicas funcionarem sem login;
10. Páginas privadas exigirem autorização;
11. Páginas ocultas funcionarem somente pelo link;
12. ACLs puderem ser atribuídas;
13. Permissões puderem ser herdadas;
14. Usuários puderem ter a senha redefinida;
15. O painel mostrar presença online;
16. Flags puderem alterar o comportamento de páginas;
17. Um usuário puder abrir chamado;
18. O chamado aceitar imagem;
19. A imagem for salva no PostgreSQL em Base64;
20. O administrador receber notificação;
21. Usuário e administrador puderem conversar;
22. O chamado puder ser resolvido e fechado;
23. `Ctrl + I` abrir o assistente;
24. A IA responder com base na documentação autorizada;
25. A IA indicar as páginas consultadas;
26. `Ctrl + K` retornar somente conteúdos autorizados;
27. Alterações críticas forem auditadas;
28. Jobs agendados forem executados pelo BullMQ;
29. Falhas gerarem logs e notificações;
30. O sistema puder ser implantado com Docker.

---

# 27. Definição resumida

A Biblioteca de Conhecimento será uma plataforma de documentação HTML administrada por uma árvore hierárquica de pastas e páginas.

A posição de cada item definirá sua rota. Administradores poderão editar HTML, reorganizar conteúdos por drag and drop, controlar publicação, agendar lançamentos, aplicar flags e configurar permissões herdadas semelhantes às ACLs do Windows Server.

O sistema oferecerá páginas públicas, privadas e ocultas, gestão completa de usuários, presença online, reset de senha, central de chamados com chat e imagens armazenadas em Base64 no PostgreSQL, notificações em tempo real e um assistente de IA com RAG acessível por `Ctrl + I`.

A arquitetura será baseada em Angular, NestJS, PostgreSQL, pgvector, Redis e BullMQ, sem S3, MinIO ou qualquer bucket na versão atual.