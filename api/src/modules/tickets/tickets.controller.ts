import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import {
  AddTicketMessageDto,
  CreateTicketDto,
  UpdateTicketDto,
} from './dto/tickets.dto';
import { TicketsService } from './tickets.service';

@ApiTags('tickets')
@Controller('tickets')
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  list(@CurrentAuth() auth: SessionUserContext) {
    return this.tickets.list(auth);
  }

  @Post()
  create(
    @Body() input: CreateTicketDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.tickets.create(input, auth);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentAuth() auth: SessionUserContext) {
    return this.tickets.get(id, auth);
  }

  @Post(':id/messages')
  message(
    @Param('id') id: string,
    @Body() input: AddTicketMessageDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.tickets.message(id, input, auth);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() input: UpdateTicketDto,
    @CurrentAuth() auth: SessionUserContext,
  ) {
    return this.tickets.update(id, input, auth);
  }
}
