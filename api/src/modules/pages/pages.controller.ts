import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../auth/public.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import { PagesService } from './pages.service';
import { PublishedPagesService } from './published-pages.service';
import {
  PublishPageDto,
  SaveDraftDto,
  SchedulePageDto,
  SetPageFlagsDto,
} from './dto/pages.dto';

@ApiTags('pages')
@Controller('pages')
export class PagesController {
  constructor(
    private readonly pages: PagesService,
    private readonly publishedPages: PublishedPagesService,
  ) {}

  @Get('published')
  @Public()
  published(@Query('path') path: string) {
    return this.publishedPages.publicByPath(path);
  }

  @Get(':nodeId/draft')
  @RequirePermissions('knowledge.update')
  draft(
    @Param('nodeId') nodeId: string,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.pages.getDraft(nodeId, auth);
  }

  @Put(':nodeId/draft')
  @RequirePermissions('knowledge.update')
  save(
    @Param('nodeId') nodeId: string,
    @Body() input: SaveDraftDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.pages.saveDraft(nodeId, input, auth);
  }

  @Post(':nodeId/publish')
  @RequirePermissions('knowledge.publish')
  publish(
    @Param('nodeId') nodeId: string,
    @Body() input: PublishPageDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.pages.publish(nodeId, input, auth);
  }

  @Get(':nodeId/versions')
  @RequirePermissions('knowledge.read')
  versions(
    @Param('nodeId') nodeId: string,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.pages.versions(nodeId, auth);
  }

  @Patch(':nodeId/flags')
  @RequirePermissions('knowledge.update')
  flags(
    @Param('nodeId') nodeId: string,
    @Body() input: SetPageFlagsDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.pages.setFlags(nodeId, input.flags, auth);
  }

  @Post(':nodeId/schedules')
  @RequirePermissions('knowledge.schedule')
  schedule(
    @Param('nodeId') nodeId: string,
    @Body() input: SchedulePageDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.pages.schedule(nodeId, input, auth);
  }
}
