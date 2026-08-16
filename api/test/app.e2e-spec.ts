import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { ApiExceptionFilter } from './../src/common/api-exception.filter';

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@knowlibrary.local';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'MudeEstaSenha!2026';
const API = '/api/v1';

interface Session {
  cookies: string[];
  csrf: string;
}

interface RoleSummary {
  id: string;
  name: string;
}

interface NodeSummary {
  id: string;
  path: string;
}

interface DraftBody {
  revision: number;
  sanitizedHtml: string;
}

interface MeBody {
  user: { id: string; mustChangePassword: boolean };
}

interface PublishedBody {
  version: { sanitizedHtml: string; html?: string };
}

/** `response.body` é `any` no supertest; isolamos a conversão num lugar só. */
function body<T>(response: { body: unknown }): T {
  return response.body as T;
}

function csrfFrom(cookies: string[]): string {
  const raw = cookies.find((cookie) => cookie.startsWith('knowlibrary_csrf='));
  return decodeURIComponent(raw?.split(';')[0].split('=')[1] ?? '');
}

describe('Autorização e exposição de dados (e2e)', () => {
  let app: INestApplication<App>;
  let admin: Session;
  let editor: Session;
  let editorId: string;
  let privateNodeId: string;
  let publicNodeId: string;
  const suffix = Date.now();
  const editorEmail = `editor.e2e.${suffix}@teste.local`;
  const editorPassword = 'SenhaEditorE2E!2026';
  const temporaryPassword = 'SenhaTemporariaE2E!26';
  const E2E_ADMIN_PASSWORD = 'SenhaAdminE2E!2026';

  async function login(email: string, password: string): Promise<Session> {
    const response = await request(app.getHttpServer())
      .post(`${API}/auth/login`)
      .send({ email, password })
      .expect(201);
    const cookies = response.get('Set-Cookie') ?? [];
    return { cookies, csrf: csrfFrom(cookies) };
  }

  /**
   * O admin do seed nasce com troca de senha pendente, então a sessão não
   * autoriza nada até que a troca ocorra. Aceita a senha do seed ou a de e2e
   * para que reexecuções contra o mesmo banco continuem funcionando.
   */
  async function loginAdmin(): Promise<Session> {
    for (const password of [ADMIN_PASSWORD, E2E_ADMIN_PASSWORD]) {
      const attempt = await request(app.getHttpServer())
        .post(`${API}/auth/login`)
        .send({ email: ADMIN_EMAIL, password });
      if (attempt.status !== 201) continue;

      const cookies = attempt.get('Set-Cookie') ?? [];
      const session = { cookies, csrf: csrfFrom(cookies) };
      const me = await as(session).get(`${API}/auth/me`).expect(200);
      if (!body<MeBody>(me).user.mustChangePassword) return session;

      await as(session)
        .send('post', `${API}/auth/change-password`)
        .send({
          currentPassword: password,
          newPassword: E2E_ADMIN_PASSWORD,
        })
        .expect(201);
      return login(ADMIN_EMAIL, E2E_ADMIN_PASSWORD);
    }
    throw new Error('não foi possível autenticar o administrador do seed');
  }

  function as(session: Session) {
    return {
      get: (url: string) =>
        request(app.getHttpServer()).get(url).set('Cookie', session.cookies),
      send: (method: 'post' | 'put' | 'patch' | 'delete', url: string) =>
        request(app.getHttpServer())
          [method](url)
          .set('Cookie', session.cookies)
          .set('x-csrf-token', session.csrf),
    };
  }

  async function writeDraft(nodeId: string, html: string) {
    const draft = await as(admin)
      .get(`${API}/pages/${nodeId}/draft`)
      .expect(200);
    await as(admin)
      .send('put', `${API}/pages/${nodeId}/draft`)
      .send({ html, revision: body<DraftBody>(draft).revision })
      .expect(200);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();

    admin = await loginAdmin();

    const catalog = await as(admin)
      .get(`${API}/users/authorization/catalog`)
      .expect(200);
    const editorRole = body<{ roles: RoleSummary[] }>(catalog).roles.find(
      (role) => role.name === 'Editor',
    );
    expect(editorRole).toBeDefined();

    const created = await as(admin)
      .send('post', `${API}/users`)
      .send({
        email: editorEmail,
        displayName: 'Editor e2e',
        temporaryPassword,
        status: 'ACTIVE',
        roleIds: [editorRole?.id],
      })
      .expect(201);
    editorId = body<NodeSummary>(created).id;

    // Usuário criado pela administração recebe senha temporária; concluir a
    // troca faz parte do fluxo normal antes de qualquer outra operação.
    const provisional = await login(editorEmail, temporaryPassword);
    await as(provisional)
      .send('post', `${API}/auth/change-password`)
      .send({
        currentPassword: temporaryPassword,
        newPassword: editorPassword,
      })
      .expect(201);
    editor = await login(editorEmail, editorPassword);

    const privateNode = await as(admin)
      .send('post', `${API}/knowledge`)
      .send({
        kind: 'PAGE',
        title: `Confidencial ${suffix}`,
        visibility: 'PRIVATE',
      })
      .expect(201);
    privateNodeId = body<NodeSummary>(privateNode).id;
    await writeDraft(privateNodeId, '<p>salario do CEO</p>');

    // Negação explícita para o editor, com quebra de herança.
    await as(admin)
      .send('put', `${API}/access/nodes/${privateNodeId}/entries`)
      .send({
        entries: [
          {
            principalType: 'USER',
            userId: editorId,
            effect: 'DENY',
            permissions: ['FULL_CONTROL'],
            breaksInheritance: true,
          },
        ],
      })
      .expect(200);

    const publicNode = await as(admin)
      .send('post', `${API}/knowledge`)
      .send({
        kind: 'PAGE',
        title: `Publica ${suffix}`,
        visibility: 'PUBLIC',
      })
      .expect(201);
    publicNodeId = body<NodeSummary>(publicNode).id;
    await writeDraft(publicNodeId, '<p>ok</p><script>alert(1)</script>');
    await as(admin)
      .send('post', `${API}/pages/${publicNodeId}/publish`)
      .send({ changeSummary: 'inicial' })
      .expect(201);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('cadeia de guards', () => {
    it('expõe a saúde sem sessão', async () => {
      const response = await request(app.getHttpServer())
        .get(`${API}/health`)
        .expect(200);
      expect(body<{ status: string }>(response).status).toBe('ok');
    });

    it('exige sessão nas rotas protegidas', () =>
      request(app.getHttpServer()).get(`${API}/knowledge`).expect(401));

    it('exige CSRF nas mutações', () =>
      request(app.getHttpServer())
        .post(`${API}/knowledge`)
        .set('Cookie', admin.cookies)
        .send({ kind: 'FOLDER', title: 'sem csrf' })
        .expect(403));

    it('rejeita campos fora do DTO', () =>
      as(admin)
        .send('post', `${API}/knowledge`)
        .send({ kind: 'FOLDER', title: 'x', revision: 99 })
        .expect(400));
  });

  describe('F-03 — recuperação de senha', () => {
    it('não devolve o token e não distingue conta existente', async () => {
      const existente = await request(app.getHttpServer())
        .post(`${API}/auth/password-reset/request`)
        .send({ email: ADMIN_EMAIL })
        .expect(201);
      const inexistente = await request(app.getHttpServer())
        .post(`${API}/auth/password-reset/request`)
        .send({ email: `nao.existe.${suffix}@teste.local` })
        .expect(201);

      expect(existente.body).toEqual({ accepted: true });
      expect(existente.body).toEqual(inexistente.body);
    });
  });

  describe('F-04 — serialização da página publicada', () => {
    it('entrega apenas o HTML sanitizado ao público', async () => {
      const response = await request(app.getHttpServer())
        .get(`${API}/pages/published`)
        .query({ path: `/publica-${suffix}` })
        .expect(200);

      const published = body<PublishedBody>(response);
      expect(published.version).not.toHaveProperty('html');
      expect(published.version.sanitizedHtml).toBe('<p>ok</p>');
      expect(JSON.stringify(response.body)).not.toContain('<script>');
    });
  });

  describe('F-05 — árvore de conhecimento', () => {
    it('não revela nó privado a quem não tem concessão', async () => {
      const response = await as(editor).get(`${API}/knowledge`).expect(200);
      const paths = body<NodeSummary[]>(response).map((node) => node.path);
      expect(paths).not.toContain(`/confidencial-${suffix}`);
      expect(paths).toContain(`/publica-${suffix}`);
    });

    it('mostra a árvore completa para admin.access', async () => {
      const response = await as(admin).get(`${API}/knowledge`).expect(200);
      const paths = body<NodeSummary[]>(response).map((node) => node.path);
      expect(paths).toContain(`/confidencial-${suffix}`);
    });
  });

  describe('F-02 — ACL nos endpoints de autoria', () => {
    it('nega leitura do rascunho a quem tem DENY no nó', () =>
      as(editor).get(`${API}/pages/${privateNodeId}/draft`).expect(403));

    it('nega leitura do histórico de versões', () =>
      as(editor).get(`${API}/pages/${privateNodeId}/versions`).expect(403));

    it('nega gravação de rascunho', () =>
      as(editor)
        .send('put', `${API}/pages/${privateNodeId}/draft`)
        .send({ html: '<p>invasao</p>', revision: 2 })
        .expect(403));

    it('nega publicação', () =>
      as(editor)
        .send('post', `${API}/pages/${privateNodeId}/publish`)
        .send({ changeSummary: 'invasao' })
        .expect(403));

    it('nega agendamento', () =>
      as(editor)
        .send('post', `${API}/pages/${privateNodeId}/schedules`)
        .send({
          kind: 'UNPUBLISH',
          scheduledAt: '2027-01-01T00:00:00.000Z',
          timezone: 'America/Sao_Paulo',
        })
        .expect(403));

    it('nega alteração de flags', () =>
      as(editor)
        .send('patch', `${API}/pages/${privateNodeId}/flags`)
        .send({ flags: ['MAINTENANCE'] })
        .expect(403));

    it('nega arquivamento do nó', () =>
      as(editor)
        .send('delete', `${API}/knowledge/${privateNodeId}`)
        .expect(403));

    it('preserva o rascunho após todas as tentativas', async () => {
      const draft = await as(admin)
        .get(`${API}/pages/${privateNodeId}/draft`)
        .expect(200);
      expect(body<DraftBody>(draft).sanitizedHtml).toBe(
        '<p>salario do CEO</p>',
      );
    });

    it('libera exatamente o que a concessão permite', async () => {
      await as(admin)
        .send('put', `${API}/access/nodes/${privateNodeId}/entries`)
        .send({
          entries: [
            {
              principalType: 'USER',
              userId: editorId,
              effect: 'ALLOW',
              permissions: ['READ', 'UPDATE'],
            },
          ],
        })
        .expect(200);

      const draft = await as(editor)
        .get(`${API}/pages/${privateNodeId}/draft`)
        .expect(200);
      await as(editor)
        .send('put', `${API}/pages/${privateNodeId}/draft`)
        .send({
          html: '<p>edicao legitima</p>',
          revision: body<DraftBody>(draft).revision,
        })
        .expect(200);

      // PUBLISH não foi concedido, então continua negado.
      await as(editor)
        .send('post', `${API}/pages/${privateNodeId}/publish`)
        .send({ changeSummary: 'x' })
        .expect(403);
    });
  });

  describe('F-09 — troca obrigatória de senha', () => {
    it('bloqueia a sessão até a troca e libera depois', async () => {
      const catalog = await as(admin)
        .get(`${API}/users/authorization/catalog`)
        .expect(200);
      const leitor = body<{ roles: RoleSummary[] }>(catalog).roles.find(
        (role) => role.name === 'Leitor',
      );
      const email = `pendente.${suffix}@teste.local`;
      const temporaria = 'SenhaProvisoria!26';
      const definitiva = 'SenhaDefinitiva!2026';

      await as(admin)
        .send('post', `${API}/users`)
        .send({
          email,
          displayName: 'Pendente',
          temporaryPassword: temporaria,
          status: 'ACTIVE',
          roleIds: [leitor?.id],
        })
        .expect(201);

      const pendente = await login(email, temporaria);
      const me = await as(pendente).get(`${API}/auth/me`).expect(200);
      expect(body<MeBody>(me).user.mustChangePassword).toBe(true);

      await as(pendente).get(`${API}/knowledge`).expect(403);

      await as(pendente)
        .send('post', `${API}/auth/change-password`)
        .send({ currentPassword: temporaria, newPassword: definitiva })
        .expect(201);

      await as(pendente).get(`${API}/knowledge`).expect(200);
      await request(app.getHttpServer())
        .post(`${API}/auth/login`)
        .send({ email, password: temporaria })
        .expect(401);
    });
  });

  describe('F-12 — política de sanitização', () => {
    it('remove o esquema data: de links e preserva http(s)', async () => {
      const node = await as(admin)
        .send('post', `${API}/knowledge`)
        .send({
          kind: 'PAGE',
          title: `Esquemas ${suffix}`,
          visibility: 'PRIVATE',
        })
        .expect(201);
      const nodeId = body<NodeSummary>(node).id;
      await writeDraft(
        nodeId,
        `<a href="data:text/html;base64,PHNjcmlwdD4x">x</a>` +
          `<a href="javascript:alert(1)">y</a>` +
          `<a href="https://exemplo.test">ok</a>` +
          `<script>alert(2)</script>`,
      );

      const draft = await as(admin)
        .get(`${API}/pages/${nodeId}/draft`)
        .expect(200);
      const html = body<DraftBody>(draft).sanitizedHtml;
      expect(html).not.toContain('data:text/html');
      expect(html).not.toContain('javascript:');
      expect(html).not.toContain('<script>');
      expect(html).toContain('https://exemplo.test');
    });
  });

  describe('concorrência otimista', () => {
    it('devolve 409 para revisão desatualizada', async () => {
      const draft = await as(admin)
        .get(`${API}/pages/${publicNodeId}/draft`)
        .expect(200);
      const revision = body<DraftBody>(draft).revision;
      await as(admin)
        .send('put', `${API}/pages/${publicNodeId}/draft`)
        .send({ html: '<p>a</p>', revision })
        .expect(200);
      await as(admin)
        .send('put', `${API}/pages/${publicNodeId}/draft`)
        .send({ html: '<p>b</p>', revision })
        .expect(409);
    });
  });
});
