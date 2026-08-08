import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  TicketPriority,
  TicketState,
  TicketType,
} from '../../../generated/prisma/enums';

export class CreateTicketDto {
  @ApiProperty()
  @IsString()
  @MinLength(4)
  @MaxLength(180)
  subject!: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  description!: string;

  @ApiProperty({ enum: TicketType })
  @IsEnum(TicketType)
  type!: TicketType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  relatedNodeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  route?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  technicalData?: object;
}

export class AddTicketMessageDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body!: string;
}

export class UpdateTicketDto {
  @ApiPropertyOptional({ enum: TicketState })
  @IsOptional()
  @IsEnum(TicketState)
  state?: TicketState;

  @ApiPropertyOptional({ enum: TicketPriority })
  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: TicketPriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}
