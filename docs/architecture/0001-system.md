# ADR 0001 ? Monoreposit?rio e arquitetura de execu??o

Status: aceito em 2026-08-07.

## Decis?o

A raiz do produto cont?m `/api` para NestJS/Prisma/worker, `/web` para Angular e `/docker` para os artefatos de infraestrutura. pnpm e Nx coordenam instala??o, build e testes.

O sistema permanece um mon?lito modular com dois processos execut?veis: API HTTP/Socket.IO e worker. Ambos compartilham o mesmo dom?nio e banco. PostgreSQL com pgvector ? a fonte de verdade; Redis atende filas e presen?a. Traefik oferece uma ?nica origem para web, API e WebSocket.

## Motivos

A organiza??o reduz custo operacional e mant?m limites de dom?nio claros sem criar microsservi?os prematuros. Processar tarefas em um worker separado evita bloquear requisi??es e permite escalar o trabalho ass?ncrono de forma independente.

## Limites

N?o s?o usados S3, MinIO, Kafka, Kubernetes ou bancos adicionais. Anexos de chamados permanecem no PostgreSQL conforme o requisito do produto.
