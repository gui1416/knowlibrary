import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentAuth } from '../auth/current-auth.decorator';
import type { SessionUserContext } from '../auth/auth.types';
import { AiService } from './ai.service';
import { AskAssistantDto } from './dto/ai.dto';

@ApiTags('ai')
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('conversations')
  conversations(@CurrentAuth() auth: SessionUserContext) {
    return this.ai.conversations(auth.id);
  }

  @Get('conversations/:id/messages')
  history(@Param('id') id: string, @CurrentAuth() auth: SessionUserContext) {
    return this.ai.history(id, auth.id);
  }

  @Post('ask')
  ask(@Body() input: AskAssistantDto, @CurrentAuth() auth: SessionUserContext) {
    return this.ai.ask(input, auth);
  }
}
