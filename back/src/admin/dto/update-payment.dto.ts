import { IsString, IsIn, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdatePaymentDto {
    @ApiProperty({ example: 'paid', description: 'Estado del pago, por ejemplo "paid", o "refunded".', enum: ['pending', 'paid', 'cod', 'refunded'] })
    @IsString()
    @IsIn(['pending', 'paid', 'cod', 'refunded'])
    payment_status: string;

    @ApiPropertyOptional({ example: 'Pago recibido en efectivo en Almacén', description: 'Notas opcionales del pago' })
    @IsString()
    @IsOptional()
    notes?: string;
}
