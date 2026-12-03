import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class BulkStatusDto {
  @ApiProperty({ type: [String], description: 'IDs de los envíos (máx. 100)' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  ids: string[];

  @ApiProperty({ enum: ['in_transit', 'arrived', 'delivered'] })
  @IsIn(['in_transit', 'arrived', 'delivered'])
  status: string;

  @ApiPropertyOptional({ example: 'Almacén Tarapoto' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
