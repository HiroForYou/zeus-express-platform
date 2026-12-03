import {
  IsString,
  IsNumber,
  IsOptional,
  MinLength,
  MaxLength,
  Matches,
  IsEmail,
  IsIn,
  Min,
  Max,
  IsDefined,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const PACKAGE_SIZES = ['envelope', 'XXS', 'XS', 'S', 'M', 'L'];
const CITIES = [
  'Tarapoto',
  'Pucallpa',
  'Ayacucho',
  'Pichari',
  'San Francisco',
  'Cajamarca',
];

export class SenderDto {
  @ApiProperty({ example: 'Juan Pérez', description: 'Nombre completo del remitente' })
  @IsString()
  @MinLength(3, { message: 'Nombre debe tener al menos 3 caracteres' })
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: '12345678', description: 'DNI del remitente (8 dígitos)' })
  @IsString()
  @Matches(/^\d{8}$/, { message: 'DNI debe tener 8 dígitos numéricos' })
  dni: string;

  @ApiProperty({ example: '987654321', description: 'Celular peruano (9XXXXXXXX)' })
  @IsString()
  @Matches(/^9\d{8}$/, { message: 'Celular debe ser 9 dígitos (formato peruano 9XXXXXXXX)' })
  phone: string;

  @ApiProperty({ example: 'juan.perez@gmail.com', description: 'Correo del remitente' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Av. Los Álamos 123, Miraflores', description: 'Dirección de origen' })
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  address: string;
}

export class RecipientDto {
  @ApiProperty({ example: 'María López', description: 'Nombre del destinatario' })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  name: string;

  @ApiProperty({ example: '912345678', description: 'Celular del destinatario (9XXXXXXXX)' })
  @IsString()
  @Matches(/^9\d{8}$/)
  phone: string;

  @ApiProperty({
    example: 'Tarapoto',
    enum: CITIES,
    description: 'Ciudad de destino',
  })
  @IsString()
  @IsIn(CITIES, { message: 'Ciudad destino no válida' })
  city: string;
}

export class PackageDto {
  @ApiProperty({
    example: 'S',
    enum: PACKAGE_SIZES,
    description: 'Tamaño del paquete',
  })
  @IsString()
  @IsIn(PACKAGE_SIZES)
  size: string;

  @ApiProperty({ example: 1.5, description: 'Peso en kg (0.01 – 10)' })
  @IsNumber()
  @Min(0.01, { message: 'Peso debe ser mayor a 0' })
  @Max(10, { message: 'Peso máximo 10 kg' })
  weight: number;

  @ApiPropertyOptional({ example: 'Documentos importantes', description: 'Descripción del contenido' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class CreateShipmentDto {
  // Without @ValidateNested + @Type the nested objects are neither validated nor whitelisted,
  // and forbidNonWhitelisted rejects the whole body.
  @ApiProperty({ type: () => SenderDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => SenderDto)
  sender: SenderDto;

  @ApiProperty({ type: () => RecipientDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => RecipientDto)
  recipient: RecipientDto;

  @ApiProperty({ type: () => PackageDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => PackageDto)
  package: PackageDto;
}

