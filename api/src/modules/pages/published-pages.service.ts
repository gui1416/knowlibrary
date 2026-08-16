import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NodePermission, PageVisibility } from '../../generated/prisma/enums';
import { AccessService } from '../access/access.service';
import type { SessionUserContext } from '../auth/auth.types';

/**
 * Projeção de leitura publicada. `version.html` guarda a entrada crua do autor
 * e nunca pode ser serializada: a sanitização do backend só vale se o campo
 * bruto não viajar junto. Somente `sanitizedHtml` chega ao navegador.
 */
const publishedSelect = {
  id: true,
  nodeId: true,
  versionId: true,
  publishedAt: true,
  unpublishedAt: true,
  version: {
    select: {
      id: true,
      version: true,
      sanitizedHtml: true,
      contentHash: true,
      changeSummary: true,
      state: true,
      createdAt: true,
    },
  },
  node: {
    select: {
      id: true,
      title: true,
      slug: true,
      path: true,
      summary: true,
      tags: true,
      visibility: true,
      flags: true,
    },
  },
} as const;

@Injectable()
export class PublishedPagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async publicByPath(path: string) {
    const normalized = '/' + path.replace(/^\/+/, '');
    const redirect = await this.prisma.routeRedirect.findUnique({
      where: { oldPath: normalized },
    });
    const node = await this.prisma.knowledgeNode.findUnique({
      where: redirect ? { id: redirect.nodeId } : { path: normalized },
    });
    if (!node || node.visibility !== PageVisibility.PUBLIC) {
      throw new NotFoundException('P?gina n?o encontrada');
    }
    const publication = await this.load(node.id);
    return {
      ...publication,
      redirectTo: redirect ? node.path : undefined,
    };
  }

  async forUser(nodeId: string, auth: SessionUserContext) {
    await this.access.assert(nodeId, NodePermission.READ, auth);
    return this.load(nodeId);
  }

  private async load(nodeId: string) {
    const publication = await this.prisma.publishedPage.findUnique({
      where: { nodeId },
      select: publishedSelect,
    });
    if (!publication || publication.unpublishedAt) {
      throw new NotFoundException('P?gina n?o publicada');
    }
    return publication;
  }
}
