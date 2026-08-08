import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationType } from '../../generated/prisma/enums';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  list(recipientId: string) {
    return this.prisma.notification.findMany({
      where: { recipientId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async create(input: {
    recipientId: string;
    type: NotificationType;
    title: string;
    body: string;
    data?: object;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        recipientId: input.recipientId,
        type: input.type,
        title: input.title,
        body: input.body,
        data: input.data,
      },
    });
    this.gateway.emitToUser(
      input.recipientId,
      'notification.created',
      notification,
    );
    return notification;
  }

  async markRead(id: string, recipientId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, recipientId },
    });
    if (!notification)
      throw new NotFoundException('Notifica??o n?o encontrada');
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  markAllRead(recipientId: string) {
    return this.prisma.notification.updateMany({
      where: { recipientId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
