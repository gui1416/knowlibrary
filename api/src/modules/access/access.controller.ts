import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { NodePermission } from '../../generated/prisma/enums';
import { CurrentAuth } from '../auth/current-auth.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AccessService } from './access.service';
import { ReplaceAccessEntriesDto } from './dto/access.dto';

@ApiTags('access')
@ApiCookieAuth()
@Controller('access')
export class AccessController {
  constructor(private readonly access: AccessService) {}

  @Get('nodes/:id/entries')
  @RequirePermissions('knowledge.manage_access')
  entries(@Param('id') id: string) {
    return this.access.entries(id);
  }

  @Put('nodes/:id/entries')
  @RequirePermissions('knowledge.manage_access')
  replaceEntries(
    @Param('id') id: string,
    @Body() input: ReplaceAccessEntriesDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.access.replaceEntries(id, input.entries, auth.id);
  }

  @Get('nodes/:id/effective')
  @RequirePermissions('knowledge.manage_access')
  effective(
    @Param('id') id: string,
    @Query('permission') permission: NodePermission = NodePermission.READ,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.access.evaluate(id, permission, auth);
  }
}
