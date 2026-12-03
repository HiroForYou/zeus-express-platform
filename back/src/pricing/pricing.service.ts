import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PricingRate } from '../entities/pricing-rate.entity';
import { CalculatePriceDto } from './dto/calculate-price.dto';

export const WEIGHT_LIMITS: Record<string, number | null> = {
  envelope: null, // N/A documentos
  XXS: 0.25,
  XS: 0.5,
  S: 2,
  M: 5,
  L: 10,
};

@Injectable()
export class PricingService {
  constructor(
    @InjectRepository(PricingRate)
    private readonly pricingRepo: Repository<PricingRate>,
  ) { }

  async findAll(destination?: string, size?: string): Promise<PricingRate[]> {
    const qb = this.pricingRepo
      .createQueryBuilder('p')
      .where('p.active = :active', { active: true })
      .orderBy('p.destination')
      .addOrderBy('p.package_size');

    if (destination) {
      qb.andWhere('p.destination = :destination', { destination });
    }
    if (size) {
      qb.andWhere('p.package_size = :size', { size });
    }
    return qb.getMany();
  }

  /** Admin view: every rate, active or not. */
  async listAll(): Promise<PricingRate[]> {
    return this.pricingRepo.find({ order: { destination: 'ASC', packageSize: 'ASC' } });
  }

  async updateRate(
    id: string,
    patch: { price?: number; active?: boolean },
  ): Promise<PricingRate> {
    const rate = await this.pricingRepo.findOne({ where: { id } });
    if (!rate) {
      throw new NotFoundException({ code: 'RATE_NOT_FOUND', message: 'Tarifa no encontrada.' });
    }
    if (patch.price !== undefined) rate.price = patch.price;
    if (patch.active !== undefined) rate.active = patch.active;
    return this.pricingRepo.save(rate);
  }

  async getDestinations(): Promise<string[]> {
    const result = await this.pricingRepo
      .createQueryBuilder('p')
      .select('p.destination')
      .where('p.active = :active', { active: true })
      .distinct(true)
      .orderBy('p.destination', 'ASC')
      .getRawMany();

    return result.map(r => r.p_destination);
  }

  async calculatePrice(dto: CalculatePriceDto): Promise<{ price: number; weight_valid: boolean; weight_limit_kg: number | null }> {
    const limit = WEIGHT_LIMITS[dto.size];
    const weightValid = limit === null || dto.weight_kg <= limit;

    const rate = await this.pricingRepo.findOne({
      where: {
        destination: dto.destination,
        packageSize: dto.size,
        active: true,
      }
    });

    if (!rate) {
      throw new BadRequestException({
        code: 'INVALID_DESTINATION_OR_SIZE',
        message: 'Destino o tamaño de paquete no válido',
      });
    }

    return {
      price: Number(rate.price),
      weight_valid: weightValid,
      weight_limit_kg: limit,
    };
  }

  async getRatesByDestination(destination?: string): Promise<
    Array<{
      destination: string;
      rates: Array<{
        size: string;
        price: number;
        weightLimit: number | null;
      }>;
    }>
  > {
    const rows = await this.findAll(destination);
    const byDest = new Map<
      string,
      Array<{ size: string; price: number; weightLimit: number | null }>
    >();
    for (const r of rows) {
      if (!byDest.has(r.destination)) {
        byDest.set(r.destination, []);
      }
      byDest.get(r.destination)!.push({
        size: r.packageSize,
        price: Number(r.price),
        weightLimit: WEIGHT_LIMITS[r.packageSize] ?? null,
      });
    }
    return Array.from(byDest.entries()).map(([destination, rates]) => ({
      destination,
      rates,
    }));
  }

  async getPrice(destination: string, packageSize: string): Promise<number | null> {
    const one = await this.pricingRepo.findOne({
      where: {
        destination,
        packageSize,
        active: true,
      },
    });
    return one ? Number(one.price) : null;
  }

  static getWeightLimit(size: string): number | null {
    return WEIGHT_LIMITS[size] ?? null;
  }
}
