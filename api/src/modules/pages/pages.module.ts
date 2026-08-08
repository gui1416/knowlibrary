import { Module } from '@nestjs/common';
import { PagesController } from './pages.controller';
import { PublishedPageAccessController } from './published-page-access.controller';
import { PagesService } from './pages.service';
import { PublicationScheduler } from './publication-scheduler.service';
import { PublishedPagesService } from './published-pages.service';

@Module({
  controllers: [PagesController, PublishedPageAccessController],
  providers: [PagesService, PublicationScheduler, PublishedPagesService],
  exports: [PagesService],
})
export class PagesModule {}
