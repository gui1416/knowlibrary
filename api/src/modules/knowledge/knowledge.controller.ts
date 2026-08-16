import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import {
  CreateKnowledgeNodeDto,
  MoveKnowledgeNodeDto,
} from './dto/knowledge.dto';
import { KnowledgeService } from './knowledge.service';

@ApiTags('knowledge')
@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get()
  @RequirePermissions('knowledge.read')
  list(@CurrentAuth() auth: SessionUserContext) {
    return this.knowledge.listTree(auth);
  }

  @Post()
  @RequirePermissions('knowledge.create')
  create(
    @Body() input: CreateKnowledgeNodeDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.knowledge.create(input, auth);
  }

  @Patch(':id/move')
  @RequirePermissions('knowledge.update')
  move(
    @Param('id') id: string,
    @Body() input: MoveKnowledgeNodeDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.knowledge.move(id, input, auth);
  }

  @Delete(':id')
  @RequirePermissions('knowledge.delete')
  archive(@Param('id') id: string, @CurrentAuth() auth: SessionUserContext) {
    return this.knowledge.archive(id, auth);
  }
}
