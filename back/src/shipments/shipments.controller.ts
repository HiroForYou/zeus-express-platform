import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ShipmentsService } from './shipments.service';
import { CreateShipmentDto } from './dto/create-shipment.dto';

@ApiTags('Shipments')
@Controller('shipments')
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) { }

  // Public write endpoint: 10 shipments per minute per IP.
  @Throttle({ default: { limit: Number(process.env.THROTTLE_CREATE_LIMIT ?? 10), ttl: 60_000 } })
  @Post('create')
  @ApiOperation({ summary: 'Registrar un nuevo envío' })
  @ApiResponse({ status: 201, description: 'Envío creado exitosamente.' })
  @ApiResponse({ status: 400, description: 'Datos inválidos.' })
  async create(@Body() dto: CreateShipmentDto) {
    const data = await this.shipmentsService.create(dto);
    return {
      success: true,
      data,
      message: 'Envío registrado exitosamente.',
    };
  }

  // Codes are sequential, so slow down enumeration.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('track/:tracking_code')
  @ApiOperation({ summary: 'Rastrear un envío por código de seguimiento' })
  @ApiParam({ name: 'tracking_code', description: 'Código de seguimiento del envío' })
  @ApiResponse({ status: 200, description: 'Información del envío.' })
  @ApiResponse({ status: 404, description: 'Envío no encontrado.' })
  async track(@Param('tracking_code') trackingCode: string) {
    const data = await this.shipmentsService.track(trackingCode);
    return { success: true, data };
  }
}

