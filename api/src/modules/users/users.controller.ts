import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CreateUserDto, UpdateUserStatusDto } from './dto/create-user.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiCookieAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions('user.read')
  list() {
    return this.users.list();
  }

  @Post()
  @RequirePermissions('user.create')
  create(
    @Body() input: CreateUserDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.users.create(input, auth.id);
  }

  @Patch(':id/status')
  @RequirePermissions('user.update')
  updateStatus(
    @Param('id') id: string,
    @Body() input: UpdateUserStatusDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.users.updateStatus(id, input.status, auth.id);
  }

  @Post(':id/revoke-sessions')
  @RequirePermissions('user.update')
  revokeSessions(
    @Param('id') id: string,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.users.revokeSessions(id, auth.id);
  }

  @Get('authorization/catalog')
  @RequirePermissions('role.read')
  authorizationCatalog() {
    return this.users.listRolesAndGroups();
  }
}
