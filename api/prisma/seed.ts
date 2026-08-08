import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import {
  AccountStatus,
  AiConversationMode,
  EditorialState,
  KnowledgeNodeKind,
  PageVisibility,
  UserFlagType,
} from '../src/generated/prisma/enums';
import { createHash } from 'crypto';

const adapter = new PrismaPg({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://knowlibrary:knowlibrary@localhost:5432/knowlibrary?schema=public',
});
const prisma = new PrismaClient({ adapter });

const permissionKeys = [
  'admin.access',
  'audit.read',
  'user.read',
  'user.create',
  'user.update',
  'role.read',
  'role.manage',
  'knowledge.read',
  'knowledge.create',
  'knowledge.update',
  'knowledge.delete',
  'knowledge.publish',
  'knowledge.schedule',
  'knowledge.manage_access',
  'ticket.manage',
  'ai.use',
];

async function main() {
  const permissions = new Map<string, string>();
  for (const key of permissionKeys) {
    const permission = await prisma.permission.upsert({
      where: { key },
      create: { key, description: 'Permiss?o ' + key },
      update: {},
    });
    permissions.set(key, permission.id);
  }

  const administrator = await prisma.role.upsert({
    where: { name: 'Administrador' },
    create: {
      name: 'Administrador',
      system: true,
      description: 'Acesso integral ? plataforma',
    },
    update: {},
  });
  const editor = await prisma.role.upsert({
    where: { name: 'Editor' },
    create: {
      name: 'Editor',
      system: true,
      description: 'Cria??o e publica??o de conte?do',
    },
    update: {},
  });
  const reader = await prisma.role.upsert({
    where: { name: 'Leitor' },
    create: {
      name: 'Leitor',
      system: true,
      description: 'Consulta do conhecimento publicado',
    },
    update: {},
  });

  const rolePermissions = [
    [administrator.id, permissionKeys],
    [
      editor.id,
      [
        'knowledge.read',
        'knowledge.create',
        'knowledge.update',
        'knowledge.publish',
        'knowledge.schedule',
        'ai.use',
      ],
    ],
    [reader.id, ['knowledge.read', 'ai.use']],
  ] as const;
  for (const [roleId, keys] of rolePermissions) {
    for (const key of keys) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId,
            permissionId: permissions.get(key)!,
          },
        },
        create: { roleId, permissionId: permissions.get(key)! },
        update: {},
      });
    }
  }

  const passwordHash = await argon2.hash(
    process.env.SEED_ADMIN_PASSWORD ?? 'MudeEstaSenha!2026',
    { type: argon2.argon2id },
  );
  const admin = await prisma.user.upsert({
    where: { email: process.env.SEED_ADMIN_EMAIL ?? 'admin@knowlibrary.local' },
    create: {
      email: process.env.SEED_ADMIN_EMAIL ?? 'admin@knowlibrary.local',
      displayName: 'Administrador',
      passwordHash,
      status: AccountStatus.ACTIVE,
      mustChangePassword: true,
      roles: { create: { roleId: administrator.id } },
      flags: { create: { type: UserFlagType.AI_ACCESS } },
    },
    update: {},
  });

  let root = await prisma.knowledgeNode.findUnique({
    where: { path: '/boas-vindas' },
  });
  root ??= await prisma.knowledgeNode.create({
    data: {
      kind: KnowledgeNodeKind.FOLDER,
      title: 'Boas-vindas',
      slug: 'boas-vindas',
      path: '/boas-vindas',
      visibility: PageVisibility.PUBLIC,
      position: 0,
      depth: 0,
      createdById: admin.id,
    },
  });

  const pagePath = '/boas-vindas/primeiros-passos';
  let page = await prisma.knowledgeNode.findUnique({
    where: { path: pagePath },
  });
  if (!page) {
    const html =
      '<article><h1>Biblioteca de Conhecimento</h1><p>Seu espa?o central para documenta??o, processos e decis?es.</p></article>';
    const plainText =
      'Biblioteca de Conhecimento. Seu espa?o central para documenta??o, processos e decis?es.';
    page = await prisma.knowledgeNode.create({
      data: {
        parentId: root.id,
        kind: KnowledgeNodeKind.PAGE,
        title: 'Primeiros passos',
        slug: 'primeiros-passos',
        path: pagePath,
        visibility: PageVisibility.PUBLIC,
        position: 0,
        depth: 1,
        createdById: admin.id,
        draft: {
          create: {
            html,
            sanitizedHtml: html,
            plainText,
            updatedById: admin.id,
          },
        },
      },
    });
    const version = await prisma.pageVersion.create({
      data: {
        nodeId: page.id,
        version: 1,
        html,
        sanitizedHtml: html,
        plainText,
        contentHash: createHash('sha256').update(html).digest('hex'),
        changeSummary: 'Conte?do inicial',
        state: EditorialState.PUBLISHED,
        createdById: admin.id,
      },
    });
    await prisma.publishedPage.create({
      data: { nodeId: page.id, versionId: version.id },
    });
    await prisma.documentChunk.create({
      data: {
        nodeId: page.id,
        versionId: version.id,
        ordinal: 0,
        content: plainText,
        active: true,
      },
    });
  }

  await prisma.systemSetting.upsert({
    where: { key: 'ai.defaultMode' },
    create: { key: 'ai.defaultMode', value: AiConversationMode.LIBRARY },
    update: {},
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
