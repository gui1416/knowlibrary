import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../database/prisma.service';
import { RequirePermissions } from '../auth/require-permissions.decorator';

@ApiTags('audit')
@ApiCookieAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('audit.read')
  list(@Query('take') take = '50') {
    return this.prisma.auditLog.findMany({
      take: Math.min(Math.max(Number(take) || 50, 1), 200),
      orderBy: { createdAt: 'desc' },
    });
  }
}
