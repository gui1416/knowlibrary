import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NodePermission } from '../../generated/prisma/enums';
import { AccessService } from '../access/access.service';
import type { SessionUserContext } from '../auth/auth.types';

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async search(query: string, auth: SessionUserContext, limit = 20) {
    const term = query.trim();
    if (term.length < 2) return { items: [], pageInfo: { hasNextPage: false } };
    const publications = await this.prisma.publishedPage.findMany({
      where: {
        unpublishedAt: null,
        OR: [
          { node: { title: { contains: term, mode: 'insensitive' } } },
          { node: { summary: { contains: term, mode: 'insensitive' } } },
          { version: { plainText: { contains: term, mode: 'insensitive' } } },
        ],
      },
      include: { node: true, version: true },
      orderBy: { publishedAt: 'desc' },
      take: Math.min(Math.max(limit * 3, 20), 100),
    });

    const items = [];
    for (const publication of publications) {
      const access = await this.access.evaluate(
        publication.nodeId,
        NodePermission.READ,
        auth,
      );
      if (!access.allowed) continue;
      const content = publication.version.plainText;
      const index = content
        .toLocaleLowerCase()
        .indexOf(term.toLocaleLowerCase());
      const start = Math.max(0, index - 90);
      items.push({
        id: publication.node.id,
        title: publication.node.title,
        path: publication.node.path,
        summary: publication.node.summary,
        snippet: content.slice(start, start + 260),
        tags: publication.node.tags,
        publishedAt: publication.publishedAt,
      });
      if (items.length >= limit) break;
    }
    return {
      items,
      pageInfo: {
        hasNextPage:
          publications.length > items.length && items.length === limit,
      },
    };
  }
}
