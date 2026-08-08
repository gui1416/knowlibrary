import { Controller, Get, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import { SearchService } from './search.service';

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  search(
    @Query('q') query: string,
    @CurrentAuth() auth: SessionUserContext,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.searchService.search(query ?? '', auth, limit ?? 20);
  }
}
