import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import sanitizeHtml from 'sanitize-html';
import { PrismaService } from '../../database/prisma.service';
import {
  EditorialState,
  KnowledgeNodeKind,
  PageFlagType,
  PageVisibility,
  ScheduleKind,
  ScheduleState,
} from '../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import { PublishPageDto, SaveDraftDto, SchedulePageDto } from './dto/pages.dto';

const sanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat([
    'article',
    'section',
    'figure',
    'figcaption',
    'details',
    'summary',
  ]),
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    '*': ['class', 'id', 'title', 'aria-label', 'data-*'],
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'data'],
  allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  disallowedTagsMode: 'discard',
};

@Injectable()
export class PagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getDraft(nodeId: string) {
    const draft = await this.prisma.pageDraft.findUnique({ where: { nodeId } });
    if (!draft) throw new NotFoundException('Rascunho não encontrado');
    return draft;
  }

  async saveDraft(nodeId: string, input: SaveDraftDto, actorId: string) {
    const sanitizedHtml = sanitizeHtml(input.html, sanitizeOptions);
    const plainText = sanitizeHtml(sanitizedHtml, {
      allowedTags: [],
      allowedAttributes: {},
    })
      .replace(/\s+/g, ' ')
      .trim();
    const result = await this.prisma.pageDraft.updateMany({
      where: { nodeId, revision: input.revision },
      data: {
        html: input.html,
        sanitizedHtml,
        plainText,
        revision: { increment: 1 },
        updatedById: actorId,
      },
    });
    if (!result.count)
      throw new ConflictException('O rascunho foi alterado por outra pessoa');
    return this.getDraft(nodeId);
  }

  async publish(nodeId: string, input: PublishPageDto, actorId: string) {
    const node = await this.prisma.knowledgeNode.findUnique({
      where: { id: nodeId },
      include: { draft: true },
    });
    const draft = node?.draft;
    if (!node || node.kind !== KnowledgeNodeKind.PAGE || !draft) {
      throw new NotFoundException('Página não encontrada');
    }
    const published = await this.prisma.$transaction(async (transaction) => {
      const latest = await transaction.pageVersion.aggregate({
        where: { nodeId },
        _max: { version: true },
      });
      const version = await transaction.pageVersion.create({
        data: {
          nodeId,
          version: (latest._max.version ?? 0) + 1,
          html: draft.html,
          sanitizedHtml: draft.sanitizedHtml,
          plainText: draft.plainText,
          contentHash: createHash('sha256')
            .update(draft.sanitizedHtml)
            .digest('hex'),
          changeSummary: input.changeSummary,
          state: EditorialState.PUBLISHED,
          createdById: actorId,
        },
      });
      const publication = await transaction.publishedPage.upsert({
        where: { nodeId },
        create: { nodeId, versionId: version.id },
        update: {
          versionId: version.id,
          publishedAt: new Date(),
          unpublishedAt: null,
        },
        include: { version: true, node: true },
      });
      await transaction.documentChunk.updateMany({
        where: { nodeId },
        data: { active: false },
      });
      if (version.plainText) {
        await transaction.documentChunk.create({
          data: {
            nodeId,
            versionId: version.id,
            ordinal: 0,
            content: version.plainText,
            active: true,
          },
        });
      }
      return publication;
    });
    await this.audit.record({
      actorId,
      action: 'page.publish',
      resourceType: 'KnowledgeNode',
      resourceId: nodeId,
      after: { versionId: published.versionId },
    });
    return published;
  }

  async publishedByPath(path: string) {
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
    const resolved =
      node ??
      (redirect
        ? await this.prisma.knowledgeNode.findUnique({
            where: { id: redirect.nodeId },
          })
        : null);
    if (!resolved || resolved.visibility !== PageVisibility.PUBLIC)
      throw new NotFoundException('Página não encontrada');
    const publication = await this.prisma.publishedPage.findUnique({
      where: { nodeId: resolved.id },
      include: { version: true, node: { include: { flags: true } } },
    });
    if (!publication || publication.unpublishedAt)
      throw new NotFoundException('Página não publicada');
    return { ...publication, redirectTo: redirect ? resolved.path : undefined };
  }

  versions(nodeId: string) {
    return this.prisma.pageVersion.findMany({
      where: { nodeId },
      select: {
        id: true,
        version: true,
        state: true,
        changeSummary: true,
        contentHash: true,
        createdAt: true,
        createdBy: { select: { id: true, displayName: true } },
      },
      orderBy: { version: 'desc' },
    });
  }

  async setFlags(nodeId: string, flags: PageFlagType[], actorId: string) {
    await this.prisma.$transaction([
      this.prisma.pageFlag.deleteMany({ where: { nodeId } }),
      ...flags.map((type, priority) =>
        this.prisma.pageFlag.create({ data: { nodeId, type, priority } }),
      ),
    ]);
    await this.audit.record({
      actorId,
      action: 'page.flags.update',
      resourceType: 'KnowledgeNode',
      resourceId: nodeId,
      after: { flags },
    });
    return this.prisma.pageFlag.findMany({
      where: { nodeId },
      orderBy: { priority: 'desc' },
    });
  }

  async schedule(nodeId: string, input: SchedulePageDto, actorId: string) {
    const schedule = await this.prisma.scheduledPublication.create({
      data: {
        nodeId,
        versionId: input.versionId,
        kind: input.kind,
        scheduledAt: new Date(input.scheduledAt),
        timezone: input.timezone,
        jobId: 'publication:' + randomUUID(),
        state: ScheduleState.PENDING,
      },
    });
    await this.audit.record({
      actorId,
      action:
        input.kind === ScheduleKind.PUBLISH
          ? 'page.schedule.publish'
          : 'page.schedule.unpublish',
      resourceType: 'ScheduledPublication',
      resourceId: schedule.id,
    });
    return schedule;
  }
}
