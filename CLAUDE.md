# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Knowlibrary — internal knowledge library: hierarchical content tree, HTML authoring, editorial workflow with scheduled publication, RBAC + per-node ACL, authorized search, support tickets, real-time notifications and a source-grounded assistant.

Product docs are in Portuguese and are the source of truth for scope: `PLANO_DE_IMPLEMENTACAO.md` (backlog KL-01…KL-17, mapped to Jira epic DEV-4), `Biblioteca de Conhecimento — Plano Completo do Sistema.md` (functional spec), `Biblioteca_Prototipo_Telas.html` (UI prototype), plus `docs/architecture/`, `docs/security/`, `docs/deployment/`. User-facing strings, error messages and commit subjects follow the plan's conventions; commits are prefixed with the Jira keys they close (`DEV-28 DEV-32: implement …`).

## Commands

Node 24 + pnpm 11 (`.nvmrc`, `corepack enable`). Run everything from the repo root.

```bash
pnpm install && docker compose up -d postgres redis && pnpm --dir api prisma:deploy && pnpm --dir api prisma:seed
```

| Task                                           | Command                                                        |
| ---------------------------------------------- | -------------------------------------------------------------- |
| Dev (api + web)                                | `pnpm dev`                                                     |
| Dev, individually                              | `pnpm dev:api` / `pnpm dev:web` / `pnpm dev:worker`            |
| Typecheck / test / build / lint (all projects) | `pnpm typecheck` \| `pnpm test` \| `pnpm build` \| `pnpm lint` |
| Format check                                   | `pnpm format:check`                                            |
| API e2e                                        | `pnpm test:e2e`                                                |
| Full stack in containers                       | `pnpm docker:up` (app on :8080, Traefik dashboard :8081)       |

Single test / focused runs:

```bash
pnpm --dir api exec jest src/app.controller.spec.ts -t "should return"
```

```bash
pnpm --dir web exec ng test --watch=false --include=src/app/app.spec.ts
```

Prisma (all from `api/`, driven by `api/prisma.config.ts`):

```bash
pnpm --dir api prisma:migrate    # create+apply a dev migration
pnpm --dir api prisma:generate   # regenerate client into api/src/generated/prisma
pnpm --dir api prisma:validate
```

CI (`.github/workflows/ci.yml`) runs the full gate — `prisma:validate`, `prisma:generate` (plus a `git diff --exit-code` on the committed client), `format:check`, `lint`, `typecheck`, `test`, `build` — then brings up Postgres/Redis service containers and runs `prisma:deploy`, `prisma:seed` and `test:e2e` against a **clean** database. The e2e suite needs a migrated + seeded database; without one it fails at the admin login in `beforeAll`.

## Architecture

Nx + pnpm monorepo, three projects: `api` (NestJS), `web` (Angular), `packages/contracts` (shared TS interfaces, no runtime code). Nx targets are thin `nx:run-commands` wrappers around each project's own `pnpm --dir <proj> …` scripts (`*/project.json`) — the real definitions live in the per-project `package.json`.

**Modular monolith, two processes, one `AppModule`.** `api/src/main.ts` boots the HTTP/Socket.IO server; `api/src/worker.ts` boots the _same_ module as a bare application context with `WORKER_MODE=true`. Anything that must run exactly once cluster-wide guards on that flag — see `PublicationScheduler.processDueSchedules()` in [publication-scheduler.service.ts:18](api/src/modules/pages/publication-scheduler.service.ts:18), which returns early unless `WORKER_MODE === 'true'`. New `@Interval`/`@Cron`/queue-consuming work must do the same, or it will run in both processes.

**Two independent authorization layers.** Do not treat either as sufficient alone:

1. _RBAC (global permission keys)_ — enforced declaratively by five `APP_GUARD`s registered **in order** in [auth.module.ts](api/src/modules/auth/auth.module.ts): `ThrottlerGuard` (before the session lookup, so brute force doesn't cost a query per attempt), `SessionGuard` (opaque cookie `knowlibrary_session` → session lookup, attaches `request.auth`), `CsrfGuard` (non-GET requires `x-csrf-token` matching the session's stored hash), `PasswordChangeGuard` (a session with `mustChangePassword` authorizes nothing but `@AllowPasswordChangePending()` routes), `PermissionGuard` (`@RequirePermissions('knowledge.publish')`). `@Public()` bypasses session + CSRF. Permission keys are seeded in [seed.ts](api/prisma/seed.ts); `admin.access` short-circuits everything.
2. _ACL (per-node, hierarchical)_ — enforced imperatively inside services via `AccessService.assert()` / `.evaluate()` / `.filterByPermission()` ([access.service.ts](api/src/modules/access/access.service.ts)). It walks the materialized `path` from the node upward: deepest match wins, `DENY` beats `ALLOW` at the same level, `breaksInheritance` stops the walk, default is deny except `READ` on `PUBLIC` nodes.

**The route guard is never enough.** Every service method that reads or writes a node calls `access.assert(nodeId, NodePermission.X, auth)` with the matching node permission — `getDraft`/`saveDraft`/`setFlags` use `UPDATE`, `publish` uses `PUBLISH`, `schedule` uses `SCHEDULE`, `versions` uses `READ`, `KnowledgeService.create` uses `CREATE_CHILD` on the parent, `move` needs `MOVE` on the node _and_ `CREATE_CHILD` on the destination, `archive` uses `DELETE`. For lists, use `filterByPermission()`, which loads the whole inheritance chain in one query and decides in memory — calling `evaluate()` in a loop costs two queries per row. `SearchService` and `AiService` still over-fetch then filter per row; convert them if you touch that code. The regression suite for all of this is [access.service.spec.ts](api/src/modules/access/access.service.spec.ts) plus the e2e.

**Content lifecycle.** `KnowledgeNode` (FOLDER|PAGE, materialized `path`, `depth`, `revision`) → one `PageDraft` per page → immutable `PageVersion` on publish → `PublishedPage` points at the current version → `DocumentChunk` is the retrieval index, flipped `active` atomically inside the publish transaction. Moves recompute the whole subtree and upsert a `RouteRedirect` (308) in one transaction ([knowledge.service.ts:116](api/src/modules/knowledge/knowledge.service.ts:116)).

**Optimistic concurrency.** Mutations that carry a `revision` use `updateMany({ where: { id, revision } , data: { revision: { increment: 1 } } })` and throw `ConflictException` (409) when `count === 0`. See `PagesService.saveDraft` and `KnowledgeService.move`.

**HTML safety.** `sanitize-html` runs in `PagesService` with the allowlist at the top of [pages.service.ts:20](api/src/modules/pages/pages.service.ts:20); both `html` (raw author input) and `sanitizedHtml` are stored. Sanitizing is only half the job — the raw `html` column must never be serialized on a read path, or the payload reaches the browser anyway. Read paths use the explicit `publishedSelect` projection in [published-pages.service.ts](api/src/modules/pages/published-pages.service.ts); use `select`, never `include`, when returning a `PageVersion`. The one place `html` legitimately leaves the database is the author's own draft, which is `UPDATE`-gated. Frontend sanitization is preview convenience, never the security boundary.

**Errors.** `ApiExceptionFilter` shapes every response as `{ code, message, details?, requestId }`; `requestId` comes from the `x-request-id` middleware in `main.ts`. Lists that can grow use `{ items, pageInfo: { cursor?, hasNextPage } }`.

### Prisma specifics

- The client is **generated into the repo** at `api/src/generated/prisma` and committed. Import enums and types from there (`../../generated/prisma/enums`), **never** from `@prisma/client`.
- `datasource db` has no `url`; the connection comes from `prisma.config.ts` and, at runtime, from `PrismaService`'s `@prisma/adapter-pg` driver adapter.
- Postgres is `pgvector/pgvector:pg17`; `docker/postgres/init.sql` enables the extensions. Never hand-edit `api/prisma/migrations/`.

### Web

Angular 22, zoneless (no `zone.js` dependency): standalone components driven by signals, templates inline in the `.ts` files, global SCSS in `web/src/styles.scss` (no per-component style files). State that the template reads must live in signals or change detection won't fire. `ApiService` centralizes all HTTP; `csrfInterceptor` reads the readable `knowlibrary_csrf` cookie and sets `x-csrf-token` on mutations; `authGuard` gates the authenticated shell by calling `/auth/me`.

## Gotchas

- **Mangled accents.** Many committed files (most of `web/src/app/features/*`, several API services, the docs, `README.md`) have Portuguese accented characters replaced by literal `?` — e.g. `'Credenciais inv?lidas'`. Don't "fix" them wholesale as a side effect of an unrelated edit, and don't copy the pattern into new strings: write proper UTF-8 (`inválidas`). When editing such a file, match the exact existing bytes for `old_string`.
- **`web/proxy.conf.json` is not wired into `angular.json`.** `ng serve` therefore does not proxy `/api` and `/socket.io` to :3000, so the browser hits the dev server for relative API paths. Add `"proxyConfig": "proxy.conf.json"` to the serve options if you need a working `pnpm dev` browser session.
- **`nx run web:lint` runs `tsc --noEmit`, not a linter** — it duplicates `typecheck`. Only `api` has a real ESLint config.
- **Jest can't `require()` the ESM-only `htmlparser2@12`** that `sanitize-html` depends on. It works at runtime only because Node 24 supports `require(esm)`; Jest's module runtime does not. [jest-e2e.json](api/test/jest-e2e.json) therefore transforms that dependency chain to CJS and compiles with `module: commonjs` (which also downlevels Prisma's dynamic `import()` of the WASM compiler, avoiding `--experimental-vm-modules`). Any new unit test that imports `PagesService` or `PrismaClient` needs the same treatment.
- **Seeded and admin-created users start with `mustChangePassword`**, and `PasswordChangeGuard` now enforces it — a fresh admin gets 403 on everything until it calls `POST /auth/change-password`. Scripts and tests that log in as the seeded admin must complete that step first; the e2e's `loginAdmin()` shows the pattern.
- `img` is **not** in the sanitizer's `allowedTags`, so every image is stripped even though `allowedAttributes` and `allowedSchemesByTag` configure `img`. Authors cannot embed images at all; adding the tag is a deliberate policy decision, not a bug fix.
- The `/s/{token}` hidden-page route is specified in the plan and `KnowledgeNode.hiddenToken` is populated, but no controller serves it yet.
- `AiService` is a keyword-retrieval placeholder that echoes source excerpts; there is no LLM or embedding provider wired up. The intended adapter contracts (`LlmProvider`, `EmbeddingProvider`) are in `PLANO_DE_IMPLEMENTACAO.md` §3.2.
- BullMQ is configured in `AppModule` but there are no queues or processors; the worker process exists solely for `PublicationScheduler`'s `@Interval`.
- Cursor pagination (`{ items, pageInfo }`) only exists in `SearchService`, and its `hasNextPage` is miscalculated. Other list endpoints return everything or a hard-coded cap.
