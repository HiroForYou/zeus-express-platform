import { IsString, IsOptional, IsIn, Matches, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateStatusDto {
  @ApiProperty({
    example: 'in_transit',
    enum: ['in_transit', 'arrived', 'delivered'],
    description: 'Nuevo estado del envío',
  })
  @IsString()
  @IsIn(['in_transit', 'arrived', 'delivered'])
  status: string;

  @ApiPropertyOptional({ example: 'Lima', description: 'Ubicación actual del paquete' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ example: '2025-12-31', description: 'Fecha estimada de entrega (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'eta_date debe tener formato YYYY-MM-DD' })
  eta_date?: string;

  @ApiPropertyOptional({ example: 'En camino al almacén', description: 'Notas adicionales' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

