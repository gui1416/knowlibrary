import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  AccessEffect,
  NodePermission,
  PrincipalType,
} from '../../../generated/prisma/enums';

export class AccessEntryDto {
  @ApiProperty({ enum: PrincipalType })
  @IsEnum(PrincipalType)
  principalType!: PrincipalType;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsUUID()
  roleId?: string;

  @IsOptional()
  @IsUUID()
  groupId?: string;

  @ApiProperty({ enum: AccessEffect })
  @IsEnum(AccessEffect)
  effect!: AccessEffect;

  @ApiProperty({ enum: NodePermission, isArray: true })
  @IsArray()
  @IsEnum(NodePermission, { each: true })
  permissions!: NodePermission[];

  @IsBoolean()
  inherited = false;

  @IsBoolean()
  breaksInheritance = false;
}

export class ReplaceAccessEntriesDto {
  @ApiProperty({ type: [AccessEntryDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AccessEntryDto)
  entries!: AccessEntryDto[];
}
