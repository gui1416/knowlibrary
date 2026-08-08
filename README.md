# Knowlibrary

Biblioteca interna de conhecimento com portal, autoria HTML, publica??o, controle de acesso, pesquisa, chamados, notifica??es e assistente com fontes.

## Estrutura

- `/api`: backend NestJS, Prisma, worker e contratos REST/Socket.IO.
- `/web`: frontend Angular responsivo.
- `/docker`: imagens, proxy e inicializa??o do PostgreSQL.
- `/packages/contracts`: tipos compartilhados.
- `docker-compose.yml`: PostgreSQL/pgvector, Redis, API, worker, web e Traefik.

## Pr?-requisitos

O projeto usa Node.js 24 e pnpm 11. No WSL atual, ambos j? est?o instalados via NVM/Corepack.

```bash
source ~/.nvm/nvm.sh
nvm use
corepack enable
```

Para executar tudo em containers, instale Docker Desktop com integra??o para Ubuntu/WSL.

## Primeiro uso local

```bash
cp .env.example .env
pnpm install
docker compose up -d postgres redis
pnpm --dir api prisma:deploy
pnpm --dir api prisma:seed
pnpm dev
```

- Web: http://localhost:4200
- API: http://localhost:3000/api/v1
- OpenAPI: http://localhost:3000/api/docs
- Sa?de: http://localhost:3000/api/v1/health

Conta inicial: `admin@knowlibrary.local`. A senha vem de `SEED_ADMIN_PASSWORD` e deve ser alterada no primeiro acesso.

## Ambiente completo com Docker

```bash
cp .env.example .env
docker compose up -d --build
pnpm --dir api prisma:seed
```

A aplica??o fica em http://localhost:8080 e o painel local do Traefik em http://localhost:8081.

## Qualidade

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm format:check
```

O schema est? em `api/prisma/schema.prisma`; a migra??o inicial e o seed s?o versionados em `api/prisma`.

## Seguran?a

Sess?es usam tokens opacos armazenados como hash e cookies HttpOnly. Muta??es exigem CSRF, senhas usam Argon2id, HTML ? sanitizado no backend e cada busca/consulta da IA passa pela autoriza??o do conte?do. Consulte `docs/security/model.md`.

## Planejamento

O roteiro completo e o v?nculo com o ?pico Jira DEV-4 est?o em `PLANO_DE_IMPLEMENTACAO.md`.
