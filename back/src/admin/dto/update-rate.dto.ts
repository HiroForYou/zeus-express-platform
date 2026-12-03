import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class UpdateRateDto {
  @ApiPropertyOptional({ example: 15.5, description: 'Precio en soles (0.5 – 1000)' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.5)
  @Max(1000)
  price?: number;

  @ApiPropertyOptional({ description: 'false deshabilita esta combinación destino/tamaño' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
