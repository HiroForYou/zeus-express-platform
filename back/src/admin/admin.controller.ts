import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Body,
  Query,
  Res,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { Response } from 'express';
import { ShipmentsService } from '../shipments/shipments.service';
import { ShipmentsStatsService } from '../shipments/shipments-stats.service';
import { PricingService, WEIGHT_LIMITS } from '../pricing/pricing.service';
import { Shipment } from '../entities/shipment.entity';
import { User } from '../entities/user.entity';
import { JwtAuthGuard } from './jwt-auth.guard';
import { CurrentAdmin } from './current-admin.decorator';
import { UpdateStatusDto } from './dto/update-status.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { CancelShipmentDto } from './dto/cancel-shipment.dto';
import { ListShipmentsQuery } from './dto/list-shipments.query';
import { BulkStatusDto } from './dto/bulk-status.dto';
import { AddNoteDto } from './dto/add-note.dto';
import { UpdateRateDto } from './dto/update-rate.dto';
import { toCsv } from '../common/csv';
import { limaDateKey } from '../common/lima-time';

const INTERNAL = '[interno] ';

@ApiTags('Admin')
@ApiBearerAuth('jwt')
@Controller('admin')
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(
    private readonly shipmentsService: ShipmentsService,
    private readonly statsService: ShipmentsStatsService,
    private readonly pricingService: PricingService,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) { }

  private listItem(s: Shipment) {
    return {
      id: s.id,
      tracking_code: s.trackingCode,
      sender_name: s.senderName,
      recipient_name: s.recipientName,
      destination_city: s.destinationCity,
      package_size: s.packageSize,
      package_weight: Number(s.packageWeight),
      price: Number(s.price),
      status: s.status,
      payment_status: s.paymentStatus,
      created_at: s.createdAt.toISOString(),
    };
  }

  // ── Shipments ────────────────────────────────────────────────────────────

  @Get('shipments')
  @ApiOperation({ summary: 'Listar envíos con filtros, orden y paginación' })
  @ApiResponse({ status: 200, description: 'Lista paginada de envíos.' })
  async listShipments(@Query() query: ListShipmentsQuery) {
    const result = await this.shipmentsService.findAll(query);
    return {
      success: true,
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        total_pages: Math.max(1, Math.ceil(result.total / result.limit)),
      },
      data: result.items.map((s) => this.listItem(s)),
    };
  }

  @Get('shipments/export')
  @ApiOperation({ summary: 'Exportar a CSV los envíos que cumplen los filtros (máx. 5000)' })
  async exportShipments(@Query() query: ListShipmentsQuery, @Res() res: Response) {
    const rows = await this.shipmentsService.findForExport(query);
    const csv = toCsv(
      [
        'Código', 'Fecha (Lima)', 'Remitente', 'DNI remitente', 'Celular remitente',
        'Destinatario', 'Celular destinatario', 'Destino', 'Tamaño', 'Peso (kg)',
        'Precio (S/)', 'Estado', 'Pago',
      ],
      rows.map((s) => [
        s.trackingCode, limaDateKey(s.createdAt), s.senderName, s.senderDni, s.senderPhone,
        s.recipientName, s.recipientPhone, s.destinationCity, s.packageSize,
        Number(s.packageWeight), Number(s.price).toFixed(2), s.status, s.paymentStatus,
      ]),
    );
    res
      .setHeader('Content-Type', 'text/csv; charset=utf-8')
      .setHeader(
        'Content-Disposition',
        `attachment; filename="envios-${limaDateKey(new Date())}.csv"`,
      )
      .send(csv);
  }

  @Patch('shipments/bulk-status')
  @ApiOperation({ summary: 'Actualizar el estado de varios envíos (cada uno se valida por separado)' })
  async bulkStatus(@Body() dto: BulkStatusDto, @CurrentAdmin() admin: User) {
    const result = await this.shipmentsService.bulkUpdateStatus(
      dto.ids,
      { status: dto.status, location: dto.location, notes: dto.notes },
      admin.id,
    );
    return { success: true, data: result };
  }

  @Get('shipments/:id')
  @ApiOperation({ summary: 'Detalle completo de un envío con su historial' })
  @ApiParam({ name: 'id', description: 'UUID del envío' })
  @ApiResponse({ status: 404, description: 'Envío no encontrado.' })
  async getShipment(@Param('id', ParseUUIDPipe) id: string) {
    const s = await this.shipmentsService.findOne(id);
    const history = await this.shipmentsService.getTrackingHistory(s.id);

    // Resolve who made each change in a single query.
    const actorIds = [...new Set(history.map((h) => h.changedBy).filter((v): v is string => !!v))];
    const actors = actorIds.length
      ? await this.userRepo.find({ where: { id: In(actorIds) }, select: { id: true, email: true } })
      : [];
    const emailById = new Map(actors.map((u) => [u.id, u.email]));

    return {
      success: true,
      data: {
        ...this.listItem(s),
        sender_dni: s.senderDni,
        sender_phone: s.senderPhone,
        sender_email: s.senderEmail,
        origin_address: s.originAddress,
        recipient_phone: s.recipientPhone,
        destination_address: s.destinationAddress,
        package_description: s.packageDescription,
        weight_limit: WEIGHT_LIMITS[s.packageSize] ?? null,
        current_location: s.currentLocation,
        eta_date: this.shipmentsService.dateOnly(s.etaDate),
        payment_method: s.paymentMethod,
        payment_date: s.paymentDate ? new Date(s.paymentDate).toISOString() : null,
        delivered_at: s.deliveredAt ? new Date(s.deliveredAt).toISOString() : null,
        updated_at: s.updatedAt.toISOString(),
        history: history.map((h) => ({
          status: h.status,
          location: h.location,
          internal: !!h.notes?.startsWith(INTERNAL),
          notes: h.notes?.startsWith(INTERNAL) ? h.notes.slice(INTERNAL.length) : h.notes,
          actor: h.changedBy ? (emailById.get(h.changedBy) ?? null) : null,
          created_at: h.createdAt.toISOString(),
        })),
      },
    };
  }

  @Patch('shipments/:id/status')
  @ApiOperation({ summary: 'Actualizar estado de un envío' })
  @ApiResponse({ status: 400, description: 'Transición de estado no permitida.' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
    @CurrentAdmin() admin: User,
  ) {
    const shipment = await this.shipmentsService.updateStatus(id, dto, admin.id);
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
  async updatePayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentDto,
    @CurrentAdmin() admin: User,
  ) {
    const shipment = await this.shipmentsService.updatePaymentStatus(
      id,
      dto.payment_status,
      dto.notes,
      admin.id,
    );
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
  @ApiOperation({ summary: 'Cancelar un envío registrado' })
  @ApiResponse({ status: 400, description: 'No se puede cancelar el envío en su estado actual.' })
  async cancelShipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelShipmentDto,
    @CurrentAdmin() admin: User,
  ) {
    const shipment = await this.shipmentsService.cancelShipment(id, dto.reason, admin.id);
    return {
      success: true,
      message: 'Envío cancelado correctamente.',
      data: { tracking_code: shipment.trackingCode, status: shipment.status },
    };
  }

  @Post('shipments/:id/notes')
  @ApiOperation({ summary: 'Agregar una nota interna (no visible para el cliente)' })
  async addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddNoteDto,
    @CurrentAdmin() admin: User,
  ) {
    await this.shipmentsService.addInternalNote(id, dto.note, admin.id);
    return { success: true, message: 'Nota agregada.' };
  }

  // ── Dashboard ────────────────────────────────────────────────────────────

  @Get('dashboard')
  @ApiOperation({ summary: 'Métricas del negocio: hoy, serie de 14 días, ingresos y retrasos' })
  async getDashboard() {
    return { success: true, data: await this.statsService.getDashboard() };
  }

  // ── Pricing ──────────────────────────────────────────────────────────────

  @Get('pricing')
  @ApiOperation({ summary: 'Todas las tarifas, activas o no' })
  async listPricing() {
    const rates = await this.pricingService.listAll();
    return {
      success: true,
      data: rates.map((r) => ({
        id: r.id,
        destination: r.destination,
        size: r.packageSize,
        price: Number(r.price),
        active: r.active,
        updated_at: r.updatedAt.toISOString(),
      })),
    };
  }

  @Patch('pricing/:id')
  @ApiOperation({ summary: 'Cambiar el precio o activar/desactivar una tarifa' })
  async updatePricing(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRateDto) {
    const r = await this.pricingService.updateRate(id, dto);
    return {
      success: true,
      data: { id: r.id, price: Number(r.price), active: r.active },
    };
  }
}
