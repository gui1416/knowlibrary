import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  NotificationType,
  TicketPriority,
  TicketState,
} from '../../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import type { SessionUserContext } from '../auth/auth.types';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AddTicketMessageDto,
  CreateTicketDto,
  UpdateTicketDto,
} from './dto/tickets.dto';

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly gateway: NotificationsGateway,
    private readonly audit: AuditService,
  ) {}

  list(auth: SessionUserContext) {
    const manage = auth.permissions.includes('ticket.manage');
    return this.prisma.ticket.findMany({
      where: manage ? {} : { requesterId: auth.id },
      include: {
        requester: { select: { id: true, displayName: true } },
        assignee: { select: { id: true, displayName: true } },
        _count: { select: { messages: true, attachments: true } },
      },
      orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
    });
  }

  async get(id: string, auth: SessionUserContext) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        requester: { select: { id: true, displayName: true } },
        assignee: { select: { id: true, displayName: true } },
        messages: {
          include: { author: { select: { id: true, displayName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!ticket) throw new NotFoundException('Chamado n?o encontrado');
    if (
      ticket.requesterId !== auth.id &&
      !auth.permissions.includes('ticket.manage')
    ) {
      throw new ForbiddenException('Acesso negado ao chamado');
    }
    return ticket;
  }

  async create(input: CreateTicketDto, auth: SessionUserContext) {
    const ticket = await this.prisma.ticket.create({
      data: {
        subject: input.subject.trim(),
        description: input.description.trim(),
        type: input.type,
        requesterId: auth.id,
        relatedNodeId: input.relatedNodeId,
        route: input.route,
        technicalData: input.technicalData,
      },
    });
    await this.audit.record({
      actorId: auth.id,
      action: 'ticket.create',
      resourceType: 'Ticket',
      resourceId: ticket.id,
      after: { number: ticket.number, type: ticket.type },
    });
    this.gateway.server?.emit('ticket.created', ticket);
    return ticket;
  }

  async message(
    id: string,
    input: AddTicketMessageDto,
    auth: SessionUserContext,
  ) {
    const ticket = await this.get(id, auth);
    const message = await this.prisma.ticketMessage.create({
      data: { ticketId: id, authorId: auth.id, body: input.body.trim() },
      include: { author: { select: { id: true, displayName: true } } },
    });
    if (ticket.requesterId !== auth.id) {
      await this.notifications.create({
        recipientId: ticket.requesterId,
        type: NotificationType.TICKET_MESSAGE_RECEIVED,
        title: 'Nova mensagem no chamado #' + ticket.number,
        body: input.body.slice(0, 180),
        data: { ticketId: id },
      });
    } else if (ticket.assigneeId) {
      await this.notifications.create({
        recipientId: ticket.assigneeId,
        type: NotificationType.TICKET_MESSAGE_RECEIVED,
        title: 'Resposta no chamado #' + ticket.number,
        body: input.body.slice(0, 180),
        data: { ticketId: id },
      });
    }
    this.gateway.server
      ?.to('ticket:' + id)
      .emit('ticket.message.created', message);
    return message;
  }

  async update(id: string, input: UpdateTicketDto, auth: SessionUserContext) {
    if (!auth.permissions.includes('ticket.manage')) {
      throw new ForbiddenException(
        'Apenas a equipe de suporte pode atualizar o chamado',
      );
    }
    const before = await this.prisma.ticket.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('Chamado n?o encontrado');
    const now = new Date();
    const ticket = await this.prisma.ticket.update({
      where: { id },
      data: {
        state: input.state,
        priority: input.priority,
        assigneeId: input.assigneeId,
        resolvedAt: input.state === TicketState.RESOLVED ? now : undefined,
        closedAt: input.state === TicketState.CLOSED ? now : undefined,
      },
    });
    if (input.state === TicketState.RESOLVED) {
      await this.notifications.create({
        recipientId: ticket.requesterId,
        type: NotificationType.TICKET_RESOLVED,
        title: 'Chamado #' + ticket.number + ' resolvido',
        body: ticket.subject,
        data: { ticketId: id },
      });
    }
    await this.audit.record({
      actorId: auth.id,
      action: 'ticket.update',
      resourceType: 'Ticket',
      resourceId: id,
      before: { state: before.state, priority: before.priority },
      after: { state: ticket.state, priority: ticket.priority },
    });
    return ticket;
  }

  priorities() {
    return Object.values(TicketPriority);
  }
}
