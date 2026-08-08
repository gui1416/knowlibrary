import { Injectable } from '@nestjs/common';
import { AuditResult } from '../../generated/prisma/enums';
import { PrismaService } from '../../database/prisma.service';

export interface AuditEntry {
  actorId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  result?: AuditResult;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: entry.actorId,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        result: entry.result ?? AuditResult.SUCCESS,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        requestId: entry.requestId,
        before: entry.before as never,
        after: entry.after as never,
        metadata: entry.metadata as never,
      },
    });
  }
}
