import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NodePermission, PageVisibility } from '../../generated/prisma/enums';
import { AccessService } from '../access/access.service';
import type { SessionUserContext } from '../auth/auth.types';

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
    const node = redirect
      ? await this.prisma.knowledgeNode.findUnique({
          where: { id: redirect.nodeId },
        })
      : await this.prisma.knowledgeNode.findUnique({
          where: { path: normalized },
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
      include: { version: true, node: { include: { flags: true } } },
    });
    if (!publication || publication.unpublishedAt) {
      throw new NotFoundException('P?gina n?o publicada');
    }
    return publication;
  }
}
