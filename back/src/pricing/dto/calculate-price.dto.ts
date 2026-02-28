import { IsString, IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CalculatePriceDto {
    @ApiProperty({ example: 'Tarapoto', description: 'Ciudad destino' })
    @IsString()
    destination: string;

    @ApiProperty({ example: 'M', description: 'Tamaño del paquete', enum: ['envelope', 'XXS', 'XS', 'S', 'M', 'L'] })
    @IsString()
    size: string;

    @ApiProperty({ example: 4.5, description: 'Peso del paquete en kg' })
    @IsNumber()
    @Min(0)
    weight_kg: number;
}
