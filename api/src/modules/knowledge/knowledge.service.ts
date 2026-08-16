import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import {
  KnowledgeNodeKind,
  NodePermission,
  PageVisibility,
} from '../../generated/prisma/enums';
import { AccessService } from '../access/access.service';
import type { SessionUserContext } from '../auth/auth.types';
import { AuditService } from '../audit/audit.service';
import {
  CreateKnowledgeNodeDto,
  MoveKnowledgeNodeDto,
} from './dto/knowledge.dto';

@Injectable()
export class KnowledgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  /**
   * A permissão global `knowledge.read` só autoriza a chamada; cada nó ainda
   * passa pela ACL, senão títulos e caminhos de conteúdo privado vazam para
   * qualquer usuário autenticado.
   */
  async listTree(auth: SessionUserContext) {
    const nodes = await this.loadTree();
    return this.access.filterByPermission(nodes, NodePermission.READ, auth);
  }

  private loadTree() {
    return this.prisma.knowledgeNode.findMany({
      where: { archivedAt: null },
      select: {
        id: true,
        parentId: true,
        kind: true,
        title: true,
        slug: true,
        path: true,
        visibility: true,
        summary: true,
        tags: true,
        position: true,
        depth: true,
        revision: true,
        flags: true,
        published: { select: { publishedAt: true, versionId: true } },
      },
      orderBy: [{ depth: 'asc' }, { position: 'asc' }, { title: 'asc' }],
    });
  }

  async create(input: CreateKnowledgeNodeDto, auth: SessionUserContext) {
    const actorId = auth.id;
    const parent = input.parentId
      ? await this.prisma.knowledgeNode.findUnique({
          where: { id: input.parentId },
        })
      : null;
    if (input.parentId && !parent)
      throw new NotFoundException('Pasta pai não encontrada');
    if (parent?.kind !== KnowledgeNodeKind.FOLDER && parent) {
      throw new BadRequestException('Somente pastas podem receber conteúdo');
    }
    if (parent) {
      await this.access.assert(parent.id, NodePermission.CREATE_CHILD, auth);
    }

    const slug = this.slugify(input.slug || input.title);
    const depth = (parent?.depth ?? -1) + 1;
    if (depth > 12)
      throw new BadRequestException('Profundidade máxima excedida');
    const path = parent ? parent.path + '/' + slug : '/' + slug;
    const position = await this.prisma.knowledgeNode.count({
      where: { parentId: input.parentId ?? null, archivedAt: null },
    });

    try {
      const node = await this.prisma.knowledgeNode.create({
        data: {
          parentId: input.parentId,
          kind: input.kind,
          title: input.title.trim(),
          slug,
          path,
          depth,
          position,
          visibility: input.visibility ?? PageVisibility.PRIVATE,
          hiddenToken:
            input.kind === KnowledgeNodeKind.PAGE
              ? randomBytes(24).toString('base64url')
              : null,
          createdById: actorId,
          draft:
            input.kind === KnowledgeNodeKind.PAGE
              ? {
                  create: {
                    html: '',
                    sanitizedHtml: '',
                    plainText: '',
                    updatedById: actorId,
                  },
                }
              : undefined,
        },
        include: { draft: true },
      });
      await this.audit.record({
        actorId,
        action: 'knowledge.create',
        resourceType: 'KnowledgeNode',
        resourceId: node.id,
        after: { title: node.title, path: node.path, kind: node.kind },
      });
      return node;
    } catch (error) {
      if (String(error).includes('Unique constraint')) {
        throw new ConflictException('Já existe um item com este endereço');
      }
      throw error;
    }
  }

  async move(
    id: string,
    input: MoveKnowledgeNodeDto,
    auth: SessionUserContext,
  ) {
    const actorId = auth.id;
    const node = await this.prisma.knowledgeNode.findUnique({ where: { id } });
    if (!node) throw new NotFoundException('Item não encontrado');
    await this.access.assert(id, NodePermission.MOVE, auth);
    const parent = input.parentId
      ? await this.prisma.knowledgeNode.findUnique({
          where: { id: input.parentId },
        })
      : null;
    if (input.parentId && !parent)
      throw new NotFoundException('Pasta pai não encontrada');
    if (parent) {
      // Mover é também criar sob o destino: sem esta checagem, MOVE num nó
      // permitido serviria para enfiar conteúdo dentro de uma pasta negada.
      await this.access.assert(parent.id, NodePermission.CREATE_CHILD, auth);
    }
    if (
      parent &&
      (parent.id === node.id || parent.path.startsWith(node.path + '/'))
    ) {
      throw new BadRequestException('A movimentação criaria um ciclo');
    }
    if (parent?.kind !== KnowledgeNodeKind.FOLDER && parent) {
      throw new BadRequestException('O destino precisa ser uma pasta');
    }

    const oldPath = node.path;
    const newDepth = (parent?.depth ?? -1) + 1;
    const newPath = parent ? parent.path + '/' + node.slug : '/' + node.slug;
    const depthDelta = newDepth - node.depth;
    const descendants = await this.prisma.knowledgeNode.findMany({
      where: { path: { startsWith: oldPath + '/' } },
      select: { id: true, path: true, depth: true },
    });
    if (
      Math.max(
        newDepth,
        ...descendants.map((item) => item.depth + depthDelta),
      ) > 12
    ) {
      throw new BadRequestException('Profundidade máxima excedida');
    }

    const moved = await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.knowledgeNode.updateMany({
        where: { id, revision: input.revision },
        data: {
          parentId: input.parentId ?? null,
          position: input.position,
          path: newPath,
          depth: newDepth,
          revision: { increment: 1 },
        },
      });
      if (!updated.count)
        throw new ConflictException('O item foi alterado por outra pessoa');
      for (const descendant of descendants) {
        await transaction.knowledgeNode.update({
          where: { id: descendant.id },
          data: {
            path: newPath + descendant.path.slice(oldPath.length),
            depth: descendant.depth + depthDelta,
            revision: { increment: 1 },
          },
        });
      }
      if (oldPath !== newPath) {
        await transaction.routeRedirect.upsert({
          where: { oldPath },
          create: { oldPath, nodeId: id, statusCode: 308 },
          update: { nodeId: id, statusCode: 308 },
        });
      }
      return transaction.knowledgeNode.findUniqueOrThrow({ where: { id } });
    });

    await this.audit.record({
      actorId,
      action: 'knowledge.move',
      resourceType: 'KnowledgeNode',
      resourceId: id,
      before: { path: oldPath },
      after: { path: moved.path },
    });
    return moved;
  }

  async archive(id: string, auth: SessionUserContext) {
    const actorId = auth.id;
    await this.access.assert(id, NodePermission.DELETE, auth);
    const node = await this.prisma.knowledgeNode.update({
      where: { id },
      data: { archivedAt: new Date(), revision: { increment: 1 } },
    });
    await this.audit.record({
      actorId,
      action: 'knowledge.archive',
      resourceType: 'KnowledgeNode',
      resourceId: id,
    });
    return node;
  }

  private slugify(value: string) {
    const slug = value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!slug || ['api', 'admin', 'login', 'assets', 's'].includes(slug)) {
      throw new BadRequestException('Endereço inválido ou reservado');
    }
    return slug;
  }
}
