import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import {
  EditorialState,
  ScheduleKind,
  ScheduleState,
} from '../../generated/prisma/enums';

@Injectable()
export class PublicationScheduler {
  private readonly logger = new Logger(PublicationScheduler.name);

  constructor(private readonly prisma: PrismaService) {}

  @Interval(15_000)
  async processDueSchedules() {
    if (process.env.WORKER_MODE !== 'true') return;

    const schedules = await this.prisma.scheduledPublication.findMany({
      where: {
        state: ScheduleState.PENDING,
        scheduledAt: { lte: new Date() },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 10,
    });

    for (const schedule of schedules) {
      const claimed = await this.prisma.scheduledPublication.updateMany({
        where: { id: schedule.id, state: ScheduleState.PENDING },
        data: {
          state: ScheduleState.RUNNING,
          attempts: { increment: 1 },
          lastError: null,
        },
      });
      if (!claimed.count) continue;

      try {
        if (schedule.kind === ScheduleKind.UNPUBLISH) {
          await this.prisma.publishedPage.updateMany({
            where: { nodeId: schedule.nodeId, unpublishedAt: null },
            data: { unpublishedAt: new Date() },
          });
          await this.prisma.documentChunk.updateMany({
            where: { nodeId: schedule.nodeId },
            data: { active: false },
          });
        } else {
          if (!schedule.versionId) {
            throw new Error('Agendamento de publica??o sem vers?o');
          }
          await this.prisma.$transaction([
            this.prisma.publishedPage.upsert({
              where: { nodeId: schedule.nodeId },
              create: {
                nodeId: schedule.nodeId,
                versionId: schedule.versionId,
              },
              update: {
                versionId: schedule.versionId,
                publishedAt: new Date(),
                unpublishedAt: null,
              },
            }),
            this.prisma.pageVersion.update({
              where: { id: schedule.versionId },
              data: { state: EditorialState.PUBLISHED },
            }),
            this.prisma.documentChunk.updateMany({
              where: { nodeId: schedule.nodeId },
              data: { active: false },
            }),
            this.prisma.documentChunk.updateMany({
              where: { versionId: schedule.versionId },
              data: { active: true },
            }),
          ]);
        }

        await this.prisma.scheduledPublication.update({
          where: { id: schedule.id },
          data: {
            state: ScheduleState.COMPLETED,
            completedAt: new Date(),
          },
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Falha desconhecida';
        this.logger.error(
          'Falha no agendamento ' + schedule.id + ': ' + message,
        );
        await this.prisma.scheduledPublication.update({
          where: { id: schedule.id },
          data: {
            state: ScheduleState.FAILED,
            lastError: message.slice(0, 2000),
          },
        });
      }
    }
  }
}
