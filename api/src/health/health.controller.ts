import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../database/prisma.service';
import { Public } from '../modules/auth/public.decorator';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async getHealth() {
    await this.prisma.$queryRawUnsafe('SELECT 1');
    return {
      status: 'ok',
      service: 'knowlibrary-api',
      timestamp: new Date().toISOString(),
    };
  }
}
