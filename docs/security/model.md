# Modelo de seguran?a

## Identidade

- Senhas s?o derivadas com Argon2id.
- Sess?es usam token opaco; somente o hash ? persistido.
- Cookies de sess?o s?o HttpOnly, SameSite=Lax e Secure em produ??o.
- Requisi??es mut?veis exigem o token CSRF do cookie leg?vel.
- Bloqueio progressivo, reset de uso ?nico e revoga??o administrativa s?o auditados.

## Autoriza??o

RBAC concede permiss?es globais. ACL aplica permiss?es por n? a usu?rios, pap?is e grupos, com heran?a interromp?vel. No mesmo n?vel, nega??o prevalece. Conte?do privado sem concess?o ? negado.

Pesquisa, leitura publicada e recupera??o do assistente verificam autoriza??o antes de devolver cada fonte.

## Conte?do

HTML ? sanitizado no backend. Scripts, handlers, objetos e esquemas perigosos s?o removidos. O frontend exibe somente `sanitizedHtml`. Segredos nunca s?o devolvidos integralmente e os logs ocultam cookies, tokens, senhas, anexos e chaves.

## Opera??o

Segredos reais pertencem ao ambiente da implanta??o. Use valores aleat?rios com pelo menos 32 caracteres e mantenha `.env` fora do controle de vers?o. Fa?a backup l?gico do PostgreSQL e valide restaura??o periodicamente.
