import { ForbiddenException } from '@nestjs/common';
import { AccessService } from './access.service';
import {
  AccessEffect,
  NodePermission,
  PageVisibility,
  PrincipalType,
} from '../../generated/prisma/enums';
import type { SessionUserContext } from '../auth/auth.types';

interface FixtureEntry {
  principalType: PrincipalType;
  userId?: string | null;
  roleId?: string | null;
  groupId?: string | null;
  effect: AccessEffect;
  permissions: NodePermission[];
  breaksInheritance?: boolean;
}

interface FixtureNode {
  id: string;
  path: string;
  visibility: PageVisibility;
  aclEntries?: FixtureEntry[];
}

const USER = 'user-1';
const ROLE = 'role-1';
const GROUP = 'group-1';

function session(
  overrides: Partial<SessionUserContext> = {},
): SessionUserContext {
  return {
    id: USER,
    email: 'leitor@teste.local',
    displayName: 'Leitor',
    status: 'ACTIVE',
    mustChangePassword: false,
    roles: ['Leitor'],
    roleIds: [ROLE],
    groupIds: [GROUP],
    permissions: ['knowledge.read'],
    flags: [],
    ...overrides,
  };
}

function entry(overrides: Partial<FixtureEntry> = {}): FixtureEntry {
  return {
    principalType: PrincipalType.USER,
    userId: USER,
    roleId: null,
    groupId: null,
    effect: AccessEffect.ALLOW,
    permissions: [NodePermission.READ],
    breaksInheritance: false,
    ...overrides,
  };
}

/** Prisma falso que resolve nós por id e por caminho, como o serviço espera. */
function build(nodes: FixtureNode[]) {
  const hydrated = nodes.map((node) => ({
    ...node,
    depth: node.path.split('/').filter(Boolean).length - 1,
    aclEntries: (node.aclEntries ?? []).map((item) => ({
      userId: null,
      roleId: null,
      groupId: null,
      breaksInheritance: false,
      ...item,
    })),
  }));

  const prisma = {
    knowledgeNode: {
      findUnique: ({ where }: { where: { id?: string; path?: string } }) =>
        Promise.resolve(
          hydrated.find(
            (node) =>
              (where.id !== undefined && node.id === where.id) ||
              (where.path !== undefined && node.path === where.path),
          ) ?? null,
        ),
      findMany: ({
        where,
        orderBy,
      }: {
        where: { path: { in: string[] } };
        orderBy?: { depth: 'desc' | 'asc' };
      }) => {
        const found = hydrated.filter((node) =>
          where.path.in.includes(node.path),
        );
        if (orderBy?.depth === 'desc') {
          found.sort((a, b) => b.depth - a.depth);
        }
        return Promise.resolve(found);
      },
    },
  };

  return new AccessService(prisma as never, { record: jest.fn() } as never);
}

const TREE: FixtureNode[] = [
  { id: 'raiz', path: '/raiz', visibility: PageVisibility.PRIVATE },
  {
    id: 'publica',
    path: '/raiz/publica',
    visibility: PageVisibility.PUBLIC,
  },
  { id: 'privada', path: '/raiz/privada', visibility: PageVisibility.PRIVATE },
  {
    id: 'filha',
    path: '/raiz/privada/filha',
    visibility: PageVisibility.PRIVATE,
  },
];

describe('AccessService', () => {
  describe('padrões', () => {
    it('nega conteúdo privado sem concessão', async () => {
      const access = build(TREE);
      const result = await access.evaluate(
        'privada',
        NodePermission.READ,
        session(),
      );
      expect(result.allowed).toBe(false);
      expect(result.effect).toBe(AccessEffect.DENY);
    });

    it('permite leitura anônima de nó público', async () => {
      const access = build(TREE);
      const result = await access.evaluate('publica', NodePermission.READ);
      expect(result.allowed).toBe(true);
    });

    it('não deixa a visibilidade pública autorizar escrita', async () => {
      const access = build(TREE);
      const result = await access.evaluate(
        'publica',
        NodePermission.UPDATE,
        session(),
      );
      expect(result.allowed).toBe(false);
    });

    it('admin.access curto-circuita a ACL', async () => {
      const access = build([
        {
          ...TREE[2],
          aclEntries: [
            entry({
              effect: AccessEffect.DENY,
              permissions: [NodePermission.FULL_CONTROL],
            }),
          ],
        },
      ]);
      const result = await access.evaluate(
        'privada',
        NodePermission.DELETE,
        session({ permissions: ['admin.access'] }),
      );
      expect(result.allowed).toBe(true);
    });
  });

  describe('herança', () => {
    it('aplica concessão do ancestral ao descendente', async () => {
      const access = build([
        { ...TREE[0], aclEntries: [entry()] },
        TREE[2],
        TREE[3],
      ]);
      const result = await access.evaluate(
        'filha',
        NodePermission.READ,
        session(),
      );
      expect(result.allowed).toBe(true);
      expect(result.source).toBe('/raiz');
    });

    it('o nó mais profundo prevalece sobre o ancestral', async () => {
      const access = build([
        { ...TREE[0], aclEntries: [entry()] },
        {
          ...TREE[2],
          aclEntries: [entry({ effect: AccessEffect.DENY })],
        },
        TREE[3],
      ]);
      const result = await access.evaluate(
        'filha',
        NodePermission.READ,
        session(),
      );
      expect(result.allowed).toBe(false);
      expect(result.source).toBe('/raiz/privada');
    });

    it('DENY vence ALLOW no mesmo nível', async () => {
      const access = build([
        {
          ...TREE[2],
          aclEntries: [
            entry({ effect: AccessEffect.ALLOW }),
            entry({
              principalType: PrincipalType.ROLE,
              userId: null,
              roleId: ROLE,
              effect: AccessEffect.DENY,
            }),
          ],
        },
      ]);
      const result = await access.evaluate(
        'privada',
        NodePermission.READ,
        session(),
      );
      expect(result.allowed).toBe(false);
    });

    it('breaksInheritance interrompe a subida', async () => {
      const access = build([
        { ...TREE[0], aclEntries: [entry()] },
        {
          ...TREE[2],
          aclEntries: [
            entry({
              principalType: PrincipalType.GROUP,
              userId: null,
              groupId: 'outro-grupo',
              breaksInheritance: true,
            }),
          ],
        },
        TREE[3],
      ]);
      const result = await access.evaluate(
        'filha',
        NodePermission.READ,
        session(),
      );
      expect(result.allowed).toBe(false);
    });
  });

  describe('principais e curingas', () => {
    it('FULL_CONTROL cobre qualquer permissão', async () => {
      const access = build([
        {
          ...TREE[2],
          aclEntries: [entry({ permissions: [NodePermission.FULL_CONTROL] })],
        },
      ]);
      const result = await access.evaluate(
        'privada',
        NodePermission.PUBLISH,
        session(),
      );
      expect(result.allowed).toBe(true);
    });

    it('concede por papel e por grupo', async () => {
      for (const item of [
        entry({
          principalType: PrincipalType.ROLE,
          userId: null,
          roleId: ROLE,
        }),
        entry({
          principalType: PrincipalType.GROUP,
          userId: null,
          groupId: GROUP,
        }),
      ]) {
        const access = build([{ ...TREE[2], aclEntries: [item] }]);
        const result = await access.evaluate(
          'privada',
          NodePermission.READ,
          session(),
        );
        expect(result.allowed).toBe(true);
      }
    });

    it('ignora concessão de outro usuário', async () => {
      const access = build([
        { ...TREE[2], aclEntries: [entry({ userId: 'outro-usuario' })] },
      ]);
      const result = await access.evaluate(
        'privada',
        NodePermission.READ,
        session(),
      );
      expect(result.allowed).toBe(false);
    });
  });

  describe('assert', () => {
    it('lança 403 quando negado', async () => {
      const access = build(TREE);
      await expect(
        access.assert('privada', NodePermission.READ, session()),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('não lança quando permitido', async () => {
      const access = build([{ ...TREE[2], aclEntries: [entry()] }]);
      await expect(
        access.assert('privada', NodePermission.READ, session()),
      ).resolves.toBeUndefined();
    });
  });

  describe('filterByPermission', () => {
    it('devolve apenas os nós legíveis — regressão do vazamento da árvore', async () => {
      const access = build(TREE);
      const visible = await access.filterByPermission(
        TREE,
        NodePermission.READ,
        session(),
      );
      expect(visible.map((node) => node.path)).toEqual(['/raiz/publica']);
    });

    it('respeita concessão herdada ao filtrar', async () => {
      const nodes = [{ ...TREE[0], aclEntries: [entry()] }, TREE[2], TREE[3]];
      const access = build(nodes);
      const visible = await access.filterByPermission(
        nodes,
        NodePermission.READ,
        session(),
      );
      expect(visible.map((node) => node.path)).toEqual([
        '/raiz',
        '/raiz/privada',
        '/raiz/privada/filha',
      ]);
    });

    it('devolve tudo para admin.access sem consultar ACL', async () => {
      const access = build(TREE);
      const visible = await access.filterByPermission(
        TREE,
        NodePermission.READ,
        session({ permissions: ['admin.access'] }),
      );
      expect(visible).toHaveLength(TREE.length);
    });
  });
});
