import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Shipment } from '../entities/shipment.entity';
import { TrackingHistory } from '../entities/tracking-history.entity';
import { PricingService, WEIGHT_LIMITS } from '../pricing/pricing.service';
import { CreateShipmentDto } from './dto/create-shipment.dto';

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
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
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
    const trackingCode = await this.nextTrackingCode();
    const shipment = this.shipmentRepo.create({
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
    await this.shipmentRepo.save(shipment);
    await this.trackingRepo.save(
      this.trackingRepo.create({
        shipmentId: shipment.id,
        shipmentType: 'package',
        status: 'registered',
        location: 'Lima - Almacén Central',
        notes: 'Envío registrado',
      }),
    );
    return { tracking_code: trackingCode, price };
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
      where: { trackingCode },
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
      recipient_name: shipment.recipientName,
      current_location: shipment.currentLocation,
      eta_date: shipment.etaDate
        ? shipment.etaDate.toISOString().slice(0, 10)
        : null,
      created_at: shipment.createdAt.toISOString(),
      timeline: history.map((h) => ({
        status: h.status,
        timestamp: h.createdAt.toISOString(),
        location: h.location,
        notes: h.notes,
      })),
    };
  }

  async findAll(filters: {
    status?: string;
    destination?: string;
    from?: string;
    to?: string;
    search?: string;
  }): Promise<Shipment[]> {
    const qb = this.shipmentRepo
      .createQueryBuilder('s')
      .orderBy('s.created_at', 'DESC');
    if (filters.status) {
      qb.andWhere('s.status = :status', { status: filters.status });
    }
    if (filters.destination) {
      qb.andWhere('s.destination_city = :dest', {
        dest: filters.destination,
      });
    }
    if (filters.from) {
      qb.andWhere('s.created_at >= :from', {
        from: new Date(filters.from),
      });
    }
    if (filters.to) {
      qb.andWhere('s.created_at <= :to', {
        to: new Date(filters.to + 'T23:59:59.999Z'),
      });
    }
    if (filters.search) {
      qb.andWhere(
        '(s.tracking_code ILIKE :search OR s.sender_dni = :searchDni)',
        { search: `%${filters.search}%`, searchDni: filters.search },
      );
    }
    return qb.getMany();
  }

  async findOne(id: string): Promise<Shipment> {
    const s = await this.shipmentRepo.findOne({ where: { id } });
    if (!s) throw new NotFoundException('Envío no encontrado');
    return s;
  }

  async getTrackingHistory(shipmentId: string) {
    return this.trackingRepo.find({
      where: { shipmentId, shipmentType: 'package' },
      order: { createdAt: 'ASC' },
    });
  }

  async updateStatus(
    id: string,
    data: {
      status: string;
      location?: string;
      eta_date?: string;
      notes?: string;
    },
  ): Promise<Shipment> {
    const shipment = await this.findOne(id);
    const status = data.status as string;
    shipment.status = status;
    if (data.location != null) shipment.currentLocation = data.location;
    if (data.eta_date != null) shipment.etaDate = new Date(data.eta_date);
    if (status === 'delivered') {
      shipment.deliveredAt = new Date();
    }
    await this.shipmentRepo.save(shipment);
    await this.trackingRepo.save(
      this.trackingRepo.create({
        shipmentId: shipment.id,
        shipmentType: 'package',
        status,
        location: data.location ?? undefined,
        notes: data.notes ?? undefined,
      }),
    );
    return shipment;
  }
  async updatePaymentStatus(id: string, paymentStatus: string, notes?: string): Promise<Shipment> {
    const shipment = await this.findOne(id);
    shipment.paymentStatus = paymentStatus;

    if (paymentStatus === 'paid') {
      shipment.paymentDate = new Date();
    }

    await this.shipmentRepo.save(shipment);

    if (notes) {
      await this.trackingRepo.save(
        this.trackingRepo.create({
          shipmentId: shipment.id,
          shipmentType: 'package',
          status: shipment.status,
          notes: `Actualización de pago: ${paymentStatus}. ${notes}`,
        }),
      );
    }

    return shipment;
  }

  async cancelShipment(id: string, reason: string): Promise<Shipment> {
    const shipment = await this.findOne(id);

    if (shipment.status !== 'registered') {
      throw new BadRequestException('Solo se pueden cancelar envíos que están en estado registrado.');
    }

    shipment.status = 'cancelled';
    await this.shipmentRepo.save(shipment);

    await this.trackingRepo.save(
      this.trackingRepo.create({
        shipmentId: shipment.id,
        shipmentType: 'package',
        status: 'cancelled',
        notes: `Envío cancelado: ${reason}`,
      }),
    );

    return shipment;
  }

  async getDashboardStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const qb = this.shipmentRepo.createQueryBuilder('s');

    const totalRegisteredToday = await qb
      .where('s.created_at >= :today', { today })
      .getCount();

    const inTransit = await this.shipmentRepo.count({
      where: { status: 'in_transit' },
    });

    const deliveredToday = await this.shipmentRepo.count({
      where: { status: 'delivered', deliveredAt: Between(today, new Date()) },
    });

    const recentShipments = await this.shipmentRepo.find({
      order: { createdAt: 'DESC' },
      take: 10,
    });

    return {
      registered_today: totalRegisteredToday,
      in_transit: inTransit,
      delivered_today: deliveredToday,
      recent: recentShipments.map(s => ({
        id: s.id,
        tracking_code: s.trackingCode,
        status: s.status,
        price: Number(s.price),
        created_at: s.createdAt,
      })),
    };
  }
}
