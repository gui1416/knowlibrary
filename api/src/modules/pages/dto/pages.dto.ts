import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { PageFlagType, ScheduleKind } from '../../../generated/prisma/enums';

export class SaveDraftDto {
  @ApiProperty()
  @IsString()
  html!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  revision!: number;
}

export class PublishPageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  changeSummary?: string;
}

export class SchedulePageDto {
  @ApiProperty({ enum: ScheduleKind })
  @IsEnum(ScheduleKind)
  kind!: ScheduleKind;

  @ApiProperty()
  @IsISO8601()
  scheduledAt!: string;

  @ApiProperty({ example: 'America/Sao_Paulo' })
  @IsString()
  timezone!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  versionId?: string;
}

export class SetPageFlagsDto {
  @ApiProperty({ enum: PageFlagType, isArray: true })
  @IsArray()
  @IsEnum(PageFlagType, { each: true })
  flags!: PageFlagType[];
}
