import { IsString, IsOptional, IsIn } from 'class-validator';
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
  location?: string;

  @ApiPropertyOptional({ example: '2025-12-31', description: 'Fecha estimada de entrega (YYYY-MM-DD)' })
  @IsOptional()
  @IsString()
  eta_date?: string;

  @ApiPropertyOptional({ example: 'En camino al almacén', description: 'Notas adicionales' })
  @IsOptional()
  @IsString()
  notes?: string;
}

