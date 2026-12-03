import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Shipment } from '../entities/shipment.entity';
import { TrackingHistory } from '../entities/tracking-history.entity';
import { PricingService, WEIGHT_LIMITS } from '../pricing/pricing.service';
import { CreateShipmentDto } from './dto/create-shipment.dto';
import { assertTransition } from './shipment-status';
import { assertPaymentChange } from './payment-status';
import { limaDateKey, limaDayEnd, limaDayStart } from '../common/lima-time';

/** Where a shipment is, when the operator does not say. */
export function defaultLocation(status: string, city: string): string | null {
  switch (status) {
    case 'in_transit':
      return `En ruta a ${city}`;
    case 'arrived':
      return `Almacén ${city}`;
    case 'delivered':
      return city;
    default:
      return null;
  }
}

export interface ShipmentFilters {
  status?: string;
  payment_status?: string;
  destination?: string;
  from?: string; // YYYY-MM-DD, Lima calendar day
  to?: string;
  search?: string;
  sort?: string;
  order?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

export interface BulkResult {
  updated: string[];
  failed: Array<{ id: string; reason: string }>;
}

const SORT_COLUMNS: Record<string, string> = {
  created_at: 's.createdAt',
  price: 's.price',
  status: 's.status',
  destination: 's.destinationCity',
  tracking_code: 's.trackingCode',
};

/** "María López Torres" -> "María L." so the public tracker does not expose full names. */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

@Injectable()
export class ShipmentsService {
  constructor(
    @InjectRepository(Shipment)
    private readonly shipmentRepo: Repository<Shipment>,
    @InjectRepository(TrackingHistory)
    private readonly trackingRepo: Repository<TrackingHistory>,
    private readonly pricingService: PricingService,
  ) { }

  private async nextTrackingCode(): Promise<string> {
    // The code carries the Lima calendar day, not the UTC one (they differ after 19:00 in Lima).
    const dateStr = limaDateKey(new Date()).replace(/-/g, '');
    const prefix = `ZE-${dateStr}-`;
    const last = await this.shipmentRepo
      .createQueryBuilder('s')
      .where('s.tracking_code LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('s.tracking_code', 'DESC')
      .getOne();
    let seq = 1;
    if (last) {
      const lastSeq = parseInt(last.trackingCode.slice(-3), 10);
      seq = lastSeq + 1;
    }
    return `${prefix}${seq.toString().padStart(3, '0')}`;
  }

  async create(dto: CreateShipmentDto): Promise<{
    tracking_code: string;
    price: number;
  }> {
    const limit = WEIGHT_LIMITS[dto.package.size];
    if (limit != null && dto.package.weight > limit) {
      throw new BadRequestException({
        code: 'INVALID_PACKAGE_WEIGHT',
        message: `El peso ${dto.package.weight} kg excede el límite de ${limit} kg para tamaño ${dto.package.size}`,
        field: 'package.weight',
      });
    }
    const price = await this.pricingService.getPrice(
      dto.recipient.city,
      dto.package.size,
    );
    if (price == null) {
      throw new BadRequestException({
        code: 'INVALID_DESTINATION_OR_SIZE',
        message: 'Destino o tamaño de paquete no válido',
      });
    }
    // Two concurrent requests can compute the same code; the UNIQUE index
    // rejects the loser, so retry with a fresh sequence number.
    for (let attempt = 1; ; attempt++) {
      const trackingCode = await this.nextTrackingCode();
      try {
        await this.persistNewShipment(dto, trackingCode, price);
        return { tracking_code: trackingCode, price };
      } catch (err) {
        if (attempt >= 5 || !this.isUniqueViolation(err)) throw err;
      }
    }
  }

  private isUniqueViolation(err: unknown): boolean {
    const e = err as { code?: string; message?: string };
    return (
      e?.code === '23505' || // postgres
      /UNIQUE constraint failed/i.test(e?.message ?? '') // sqlite
    );
  }

  private async persistNewShipment(
    dto: CreateShipmentDto,
    trackingCode: string,
    price: number,
  ): Promise<void> {
    await this.shipmentRepo.manager.transaction(async (m) => {
      const shipment = m.create(Shipment, {
        trackingCode,
        senderName: dto.sender.name,
        senderDni: dto.sender.dni,
        senderPhone: dto.sender.phone,
        senderEmail: dto.sender.email,
        originAddress: dto.sender.address,
        recipientName: dto.recipient.name,
        recipientPhone: dto.recipient.phone,
        destinationCity: dto.recipient.city,
        packageSize: dto.package.size,
        packageWeight: dto.package.weight,
        packageDescription: dto.package.description ?? null,
        price,
        status: 'registered',
        paymentStatus: 'cod',
        paymentMethod: 'cash_on_delivery',
      });
      await m.save(shipment);
      await m.save(
        m.create(TrackingHistory, {
          shipmentId: shipment.id,
          shipmentType: 'package',
          status: 'registered',
          location: 'Lima - Almacén Central',
          notes: 'Envío registrado',
        }),
      );
    });
  }

  async track(trackingCode: string): Promise<{
    tracking_code: string;
    status: string;
    origin: string;
    destination: string;
    recipient_name: string;
    current_location: string | null;
    eta_date: string | null;
    created_at: string;
    timeline: Array<{
      status: string;
      timestamp: string;
      location: string | null;
      notes: string | null;
    }>;
  }> {
    const shipment = await this.shipmentRepo.findOne({
      where: { trackingCode: trackingCode.trim().toUpperCase() },
    });
    if (!shipment) {
      throw new NotFoundException({
        code: 'TRACKING_NOT_FOUND',
        message: `No se encontró un envío con el código ${trackingCode}`,
      });
    }
    const history = await this.trackingRepo.find({
      where: { shipmentId: shipment.id, shipmentType: 'package' },
      order: { createdAt: 'ASC' },
    });
    return {
      tracking_code: shipment.trackingCode,
      status: shipment.status,
      origin: 'Lima',
      destination: shipment.destinationCity,
      recipient_name: maskName(shipment.recipientName),
      current_location: shipment.currentLocation,
      eta_date: this.dateOnly(shipment.etaDate),
      created_at: shipment.createdAt.toISOString(),
      // Internal notes (e.g. payment remarks) are not public: only the status trail is.
      timeline: history
        .filter((h) => !h.notes?.startsWith('[interno]'))
        .map((h) => ({
          status: h.status,
          timestamp: h.createdAt.toISOString(),
          location: h.location,
          notes: h.notes,
        })),
    };
  }

  dateOnly(value: Date | string | null): string | null {
    if (!value) return null;
    return (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10);
  }

  private buildListQuery(filters: ShipmentFilters) {
    const qb = this.shipmentRepo.createQueryBuilder('s');
    const sortCol = SORT_COLUMNS[filters.sort ?? 'created_at'] ?? SORT_COLUMNS.created_at;
    qb.orderBy(sortCol, filters.order === 'ASC' ? 'ASC' : 'DESC');
    // Stable secondary order so pagination does not shuffle equal rows.
    if (sortCol !== 's.createdAt') qb.addOrderBy('s.createdAt', 'DESC');

    if (filters.status) qb.andWhere('s.status = :status', { status: filters.status });
    if (filters.payment_status) {
      qb.andWhere('s.paymentStatus = :pay', { pay: filters.payment_status });
    }
    if (filters.destination) {
      qb.andWhere('s.destinationCity = :dest', { dest: filters.destination });
    }
    if (filters.from) qb.andWhere('s.createdAt >= :from', { from: limaDayStart(filters.from) });
    if (filters.to) qb.andWhere('s.createdAt <= :to', { to: limaDayEnd(filters.to) });
    if (filters.search) {
      const term = filters.search.trim();
      const like = `%${term.toLowerCase().replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      qb.andWhere(
        `(LOWER(s.trackingCode) LIKE :like ESCAPE '\\'
          OR LOWER(s.senderName) LIKE :like ESCAPE '\\'
          OR LOWER(s.recipientName) LIKE :like ESCAPE '\\'
          OR s.senderDni = :term
          OR s.senderPhone = :term
          OR s.recipientPhone = :term)`,
        { like, term },
      );
    }
    return qb;
  }

  async findAll(
    filters: ShipmentFilters,
  ): Promise<{ items: Shipment[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const [items, total] = await this.buildListQuery(filters)
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { items, total, page, limit };
  }

  /** Same filters, no pagination, capped so a click cannot load the whole table. */
  async findForExport(filters: ShipmentFilters, max = 5000): Promise<Shipment[]> {
    return this.buildListQuery(filters).take(max).getMany();
  }

  async findOne(id: string): Promise<Shipment> {
    const s = await this.shipmentRepo.findOne({ where: { id } });
    if (!s) {
      throw new NotFoundException({
        code: 'SHIPMENT_NOT_FOUND',
        message: 'Envío no encontrado.',
      });
    }
    return s;
  }

  async getTrackingHistory(shipmentId: string) {
    return this.trackingRepo.find({
      where: { shipmentId, shipmentType: 'package' },
      order: { createdAt: 'ASC' },
    });
  }

  /** Saves the shipment and its history entry atomically. */
  private async saveWithHistory(
    shipment: Shipment,
    entry: { status: string; location?: string | null; notes?: string | null },
    actorId?: string,
  ): Promise<void> {
    await this.shipmentRepo.manager.transaction(async (m) => {
      await m.save(shipment);
      await m.save(
        m.create(TrackingHistory, {
          shipmentId: shipment.id,
          shipmentType: 'package',
          status: entry.status,
          location: entry.location ?? null,
          notes: entry.notes ?? null,
          changedBy: actorId ?? null,
        }),
      );
    });
  }

  async updateStatus(
    id: string,
    data: { status: string; location?: string; eta_date?: string; notes?: string },
    actorId?: string,
  ): Promise<Shipment> {
    const shipment = await this.findOne(id);
    assertTransition(shipment.status, data.status);
    shipment.status = data.status;
    const location = data.location || defaultLocation(data.status, shipment.destinationCity);
    if (location) shipment.currentLocation = location;
    if (data.eta_date) shipment.etaDate = new Date(data.eta_date);
    if (data.status === 'delivered') shipment.deliveredAt = new Date();
    await this.saveWithHistory(
      shipment,
      { status: data.status, location, notes: data.notes },
      actorId,
    );
    return shipment;
  }

  /** Applies one status to many shipments; each one is validated on its own. */
  async bulkUpdateStatus(
    ids: string[],
    data: { status: string; location?: string; notes?: string },
    actorId?: string,
  ): Promise<BulkResult> {
    const result: BulkResult = { updated: [], failed: [] };
    for (const id of [...new Set(ids)]) {
      try {
        await this.updateStatus(id, data, actorId);
        result.updated.push(id);
      } catch (err) {
        const body = (err as { getResponse?: () => unknown }).getResponse?.() as
          | { message?: string }
          | undefined;
        result.failed.push({ id, reason: body?.message ?? 'No se pudo actualizar.' });
      }
    }
    return result;
  }

  async updatePaymentStatus(
    id: string,
    paymentStatus: string,
    notes?: string,
    actorId?: string,
  ): Promise<Shipment> {
    const shipment = await this.findOne(id);
    const previous = shipment.paymentStatus;
    assertPaymentChange(shipment.status, previous, paymentStatus);
    shipment.paymentStatus = paymentStatus;
    if (paymentStatus === 'paid') shipment.paymentDate = new Date();
    await this.saveWithHistory(
      shipment,
      {
        status: shipment.status,
        notes: `[interno] Pago: ${previous} → ${paymentStatus}.${notes ? ` ${notes}` : ''}`,
      },
      actorId,
    );
    return shipment;
  }

  async cancelShipment(id: string, reason: string, actorId?: string): Promise<Shipment> {
    const shipment = await this.findOne(id);
    if (shipment.status !== 'registered') {
      throw new BadRequestException({
        code: 'CANNOT_CANCEL',
        message: 'Solo se pueden cancelar envíos que están en estado registrado.',
      });
    }
    shipment.status = 'cancelled';
    await this.saveWithHistory(
      shipment,
      { status: 'cancelled', notes: `Envío cancelado: ${reason}` },
      actorId,
    );
    return shipment;
  }

  /** Internal note: visible to staff only, status unchanged. */
  async addInternalNote(id: string, note: string, actorId?: string): Promise<void> {
    const shipment = await this.findOne(id);
    await this.trackingRepo.save(
      this.trackingRepo.create({
        shipmentId: shipment.id,
        shipmentType: 'package',
        status: shipment.status,
        notes: `[interno] ${note}`,
        changedBy: actorId ?? null,
      }),
    );
  }
}
