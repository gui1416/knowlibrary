import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import { PublishedPagesService } from './published-pages.service';

@ApiTags('pages')
@Controller('pages')
export class PublishedPageAccessController {
  constructor(private readonly publishedPages: PublishedPagesService) {}

  @Get(':nodeId/published')
  published(
    @Param('nodeId') nodeId: string,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.publishedPages.forUser(nodeId, auth);
  }
}
