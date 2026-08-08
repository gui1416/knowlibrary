import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  KnowledgeNodeKind,
  PageVisibility,
} from '../../../generated/prisma/enums';

export class CreateKnowledgeNodeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiProperty({ enum: KnowledgeNodeKind })
  @IsEnum(KnowledgeNodeKind)
  kind!: KnowledgeNodeKind;

  @ApiProperty()
  @IsString()
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({ enum: PageVisibility })
  @IsOptional()
  @IsEnum(PageVisibility)
  visibility?: PageVisibility;
}

export class MoveKnowledgeNodeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(100000)
  position!: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  revision!: number;
}
