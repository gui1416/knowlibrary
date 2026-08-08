import { Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentAuth() auth: SessionUserContext) {
    return this.notifications.list(auth.id);
  }

  @Patch(':id/read')
  read(@Param('id') id: string, @CurrentAuth() auth: SessionUserContext) {
    return this.notifications.markRead(id, auth.id);
  }

  @Post('read-all')
  readAll(@CurrentAuth() auth: SessionUserContext) {
    return this.notifications.markAllRead(auth.id);
  }
}
