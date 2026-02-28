import { Controller, Get, Post, Body, Query, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { PricingService } from './pricing.service';
import { CalculatePriceDto } from './dto/calculate-price.dto';

@ApiTags('Pricing')
@Controller('pricing')
export class PricingController {
  constructor(private readonly pricingService: PricingService) { }

  @Get()
  @ApiOperation({ summary: 'Obtener tarifas de envío por destino y tamaño' })
  @ApiQuery({ name: 'destination', required: false, description: 'Ciudad de destino' })
  @ApiQuery({ name: 'size', required: false, description: 'Tamaño del paquete (envelope, XXS, XS, S, M, L)' })
  @ApiResponse({ status: 200, description: 'Lista de tarifas disponibles.' })
  async getPricing(
    @Query('destination') destination?: string,
    @Query('size') size?: string,
  ) {
    const data = await this.pricingService.getRatesByDestination(destination);
    return { success: true, data };
  }

  @Get('destinations')
  @ApiOperation({ summary: 'Obtener la lista de ciudades destino disponibles' })
  @ApiResponse({ status: 200, description: 'Arreglo de strings con los nombres de las ciudades.' })
  async getDestinations() {
    const data = await this.pricingService.getDestinations();
    return { success: true, data };
  }

  @Post('calculate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Calcular el precio de un envío y validar restricciones de peso' })
  @ApiResponse({ status: 200, description: 'Resultado del cálculo del precio y estado de la validación del peso.' })
  @ApiResponse({ status: 400, description: 'Destino o tamaño de paquete no válido.' })
  async calculatePrice(@Body() dto: CalculatePriceDto) {
    const data = await this.pricingService.calculatePrice(dto);
    return { success: true, data };
  }
}
