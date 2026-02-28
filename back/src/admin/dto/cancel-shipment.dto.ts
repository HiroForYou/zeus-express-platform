import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CancelShipmentDto {
    @ApiProperty({ example: 'Error en dirección', description: 'Razón de la cancelación' })
    @IsString()
    @MinLength(5)
    reason: string;
}
