import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  AiMessageRole,
  NodePermission,
  UserFlagType,
} from '../../generated/prisma/enums';
import { AccessService } from '../access/access.service';
import type { SessionUserContext } from '../auth/auth.types';
import { AskAssistantDto } from './dto/ai.dto';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  conversations(userId: string) {
    return this.prisma.aiConversation.findMany({
      where: { userId, deletedAt: null },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });
  }

  async ask(input: AskAssistantDto, auth: SessionUserContext) {
    if (
      !auth.flags.includes(UserFlagType.AI_ACCESS) &&
      !auth.permissions.includes('ai.use')
    ) {
      throw new ForbiddenException(
        'O assistente n?o est? habilitado para este usu?rio',
      );
    }
    let conversation = input.conversationId
      ? await this.prisma.aiConversation.findFirst({
          where: { id: input.conversationId, userId: auth.id, deletedAt: null },
        })
      : null;
    if (input.conversationId && !conversation) {
      throw new NotFoundException('Conversa n?o encontrada');
    }
    conversation ??= await this.prisma.aiConversation.create({
      data: {
        userId: auth.id,
        nodeId: input.nodeId,
        mode: input.mode,
        title: input.question.slice(0, 90),
      },
    });
    await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: AiMessageRole.USER,
        content: input.question,
      },
    });

    const words = input.question
      .toLocaleLowerCase()
      .split(/\W+/)
      .filter((word) => word.length > 3)
      .slice(0, 8);
    const chunks = await this.prisma.documentChunk.findMany({
      where: {
        active: true,
        nodeId: input.mode === 'CURRENT_PAGE' ? input.nodeId : undefined,
        OR: words.length
          ? words.map((word) => ({
              content: { contains: word, mode: 'insensitive' },
            }))
          : undefined,
      },
      include: { node: true, version: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    const sources = [];
    for (const chunk of chunks) {
      const result = await this.access.evaluate(
        chunk.nodeId,
        NodePermission.READ,
        auth,
      );
      if (!result.allowed) continue;
      sources.push({
        nodeId: chunk.nodeId,
        title: chunk.node.title,
        path: chunk.node.path,
        versionId: chunk.versionId,
        excerpt: chunk.content.slice(0, 600),
      });
      if (sources.length === 4) break;
    }

    const answer = sources.length
      ? 'Encontrei estas informa??es na biblioteca:\n\n' +
        sources
          .map(
            (source, index) =>
              index + 1 + '. ' + source.title + ': ' + source.excerpt,
          )
          .join('\n\n')
      : 'N?o encontrei conte?do publicado e autorizado que sustente uma resposta. Tente reformular a pergunta ou ampliar o escopo da busca.';
    const message = await this.prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: AiMessageRole.ASSISTANT,
        content: answer,
        sources,
        model: 'authorized-library-retrieval',
        estimatedTokens: Math.ceil(answer.length / 4),
      },
    });
    return { conversationId: conversation.id, message, sources };
  }

  history(conversationId: string, userId: string) {
    return this.prisma.aiMessage.findMany({
      where: { conversation: { id: conversationId, userId, deletedAt: null } },
      orderBy: { createdAt: 'asc' },
    });
  }
}
