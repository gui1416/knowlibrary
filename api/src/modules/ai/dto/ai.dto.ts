import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { AiConversationMode } from '../../../generated/prisma/enums';

export class AskAssistantDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(4000)
  question!: string;

  @ApiProperty({ enum: AiConversationMode })
  @IsEnum(AiConversationMode)
  mode!: AiConversationMode;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  nodeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}
