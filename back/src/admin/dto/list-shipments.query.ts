import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PAYMENT_STATUSES, SHIPMENT_STATUSES } from '../../entities/shipment.entity';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ListShipmentsQuery {
  @ApiPropertyOptional({ enum: SHIPMENT_STATUSES })
  @IsOptional()
  @IsIn(SHIPMENT_STATUSES as readonly string[])
  status?: string;

  @ApiPropertyOptional({ enum: PAYMENT_STATUSES })
  @IsOptional()
  @IsIn(PAYMENT_STATUSES as readonly string[])
  payment_status?: string;

  @ApiPropertyOptional({ description: 'Ciudad destino exacta' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  destination?: string;

  @ApiPropertyOptional({ example: '2026-03-01', description: 'Día de Lima (YYYY-MM-DD), inclusive' })
  @IsOptional()
  @Matches(DATE, { message: 'from debe tener formato YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-03-31', description: 'Día de Lima (YYYY-MM-DD), inclusive' })
  @IsOptional()
  @Matches(DATE, { message: 'to debe tener formato YYYY-MM-DD' })
  to?: string;

  @ApiPropertyOptional({ description: 'Código, nombres, DNI o celular' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ['created_at', 'price', 'status', 'destination', 'tracking_code'] })
  @IsOptional()
  @IsIn(['created_at', 'price', 'status', 'destination', 'tracking_code'])
  sort?: string;

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'] })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  order?: 'ASC' | 'DESC';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
