# Runbook de implanta??o

1. Defina `POSTGRES_PASSWORD`, `SESSION_SECRET`, `CSRF_SECRET`, `ENCRYPTION_KEY`, `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD`.
2. Construa as imagens a partir da raiz.
3. Inicie PostgreSQL e Redis e aguarde os health checks.
4. Execute `pnpm --dir api prisma:deploy` usando a imagem/API da mesma vers?o.
5. Inicie API, worker, web e proxy.
6. Confirme `/api/v1/health`, login, leitura de p?gina, cria??o de chamado e logs do worker.
7. Ap?s a primeira implanta??o, execute o seed uma ?nica vez e altere a senha inicial.

## Retorno

Mantenha a imagem anterior dispon?vel. O retorno da aplica??o ? seguro quando a migra??o nova ? compat?vel com a vers?o anterior. Mudan?as destrutivas de schema exigem uma fase de expans?o, migra??o de dados e contra??o posterior.

## Backup

Realize backup antes de cada implanta??o com mudan?a de schema. A restaura??o s? ? considerada v?lida depois de um ensaio em banco isolado e verifica??o de usu?rios, vers?es, ACLs e chamados.
