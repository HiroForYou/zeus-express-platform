import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { ShipmentsService } from '../shipments/shipments.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { CancelShipmentDto } from './dto/cancel-shipment.dto';

@ApiTags('Admin')
@ApiBearerAuth('jwt')
@Controller('admin')
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(private readonly shipmentsService: ShipmentsService) { }

  @Get('shipments')
  @ApiOperation({ summary: 'Listar todos los envíos (con filtros opcionales)' })
  @ApiQuery({ name: 'status', required: false, description: 'Filtrar por estado' })
  @ApiQuery({ name: 'destination', required: false, description: 'Filtrar por ciudad destino' })
  @ApiQuery({ name: 'from', required: false, description: 'Fecha inicio (YYYY-MM-DD)' })
  @ApiQuery({ name: 'to', required: false, description: 'Fecha fin (YYYY-MM-DD)' })
  @ApiQuery({ name: 'search', required: false, description: 'Búsqueda libre' })
  @ApiResponse({ status: 200, description: 'Lista de envíos retornada correctamente.' })
  async listShipments(
    @Query('status') status?: string,
    @Query('destination') destination?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('search') search?: string,
  ) {
    const list = await this.shipmentsService.findAll({
      status,
      destination,
      from,
      to,
      search,
    });
    return {
      success: true,
      data: list.map((s) => ({
        id: s.id,
        tracking_code: s.trackingCode,
        sender_name: s.senderName,
        destination_city: s.destinationCity,
        package_weight: Number(s.packageWeight),
        price: Number(s.price),
        status: s.status,
        payment_status: s.paymentStatus,
        created_at: s.createdAt.toISOString(),
      })),
    };
  }

  @Get('shipments/:id')
  @ApiOperation({ summary: 'Obtener detalle completo de un envío' })
  @ApiParam({ name: 'id', description: 'UUID del envío' })
  @ApiResponse({ status: 200, description: 'Detalle del envío.' })
  @ApiResponse({ status: 404, description: 'Envío no encontrado.' })
  async getShipment(@Param('id') id: string) {
    const s = await this.shipmentsService.findOne(id);
    const history = await this.shipmentsService.getTrackingHistory(s.id);
    return {
      success: true,
      data: {
        id: s.id,
        tracking_code: s.trackingCode,
        sender_name: s.senderName,
        sender_dni: s.senderDni,
        sender_phone: s.senderPhone,
        sender_email: s.senderEmail,
        origin_address: s.originAddress,
        recipient_name: s.recipientName,
        recipient_phone: s.recipientPhone,
        destination_city: s.destinationCity,
        destination_address: s.destinationAddress,
        package_size: s.packageSize,
        package_weight: Number(s.packageWeight),
        package_description: s.packageDescription,
        price: Number(s.price),
        status: s.status,
        current_location: s.currentLocation,
        eta_date: s.etaDate?.toISOString().slice(0, 10),
        payment_status: s.paymentStatus,
        created_at: s.createdAt.toISOString(),
        updated_at: s.updatedAt.toISOString(),
        history: history.map((h) => ({
          status: h.status,
          location: h.location,
          notes: h.notes,
          created_at: h.createdAt.toISOString(),
        })),
      },
    };
  }

  @Patch('shipments/:id/status')
  @ApiOperation({ summary: 'Actualizar estado de un envío' })
  @ApiParam({ name: 'id', description: 'UUID del envío' })
  @ApiResponse({ status: 200, description: 'Estado actualizado.' })
  @ApiResponse({ status: 404, description: 'Envío no encontrado.' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    const shipment = await this.shipmentsService.updateStatus(id, {
      status: dto.status,
      location: dto.location,
      eta_date: dto.eta_date,
      notes: dto.notes,
    });
    return {
      success: true,
      data: {
        tracking_code: shipment.trackingCode,
        status: shipment.status,
        updated_at: shipment.updatedAt.toISOString(),
      },
    };
  }

  @Patch('shipments/:id/payment')
  @ApiOperation({ summary: 'Actualizar estado de pago de un envío' })
  @ApiParam({ name: 'id', description: 'UUID del envío' })
  @ApiResponse({ status: 200, description: 'Pago actualizado.' })
  @ApiResponse({ status: 404, description: 'Envío no encontrado.' })
  async updatePayment(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentDto,
  ) {
    const shipment = await this.shipmentsService.updatePaymentStatus(id, dto.payment_status, dto.notes);
    return {
      success: true,
      message: 'Estado de pago actualizado correctamente.',
      data: {
        tracking_code: shipment.trackingCode,
        payment_status: shipment.paymentStatus,
        payment_date: shipment.paymentDate,
      },
    };
  }

  @Patch('shipments/:id/cancel')
  @ApiOperation({ summary: 'Cancelar un envío' })
  @ApiParam({ name: 'id', description: 'UUID del envío' })
  @ApiResponse({ status: 200, description: 'Envío cancelado.' })
  @ApiResponse({ status: 400, description: 'No se puede cancelar el envío en su estado actual.' })
  async cancelShipment(
    @Param('id') id: string,
    @Body() dto: CancelShipmentDto,
  ) {
    const shipment = await this.shipmentsService.cancelShipment(id, dto.reason);
    return {
      success: true,
      message: 'Envío cancelado correctamente.',
      data: {
        tracking_code: shipment.trackingCode,
        status: shipment.status,
      },
    };
  }

  @Get('dashboard')
  @ApiOperation({ summary: 'Obtener métricas y estadísticas para el dashboard' })
  @ApiResponse({ status: 200, description: 'Métricas de los envíos.' })
  async getDashboard() {
    const stats = await this.shipmentsService.getDashboardStats();
    return {
      success: true,
      data: stats,
    };
  }
}
