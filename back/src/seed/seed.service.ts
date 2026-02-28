import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { PricingRate } from '../entities/pricing-rate.entity';
import { User } from '../entities/user.entity';

const PRICING_SEED: Array<{ destination: string; package_size: string; price: number }> = [
  ['Tarapoto', 8, 8, 10, 12, 17, 22],
  ['Pucallpa', 8, 8, 10, 12, 14, 18],
  ['Ayacucho', 8, 8, 10, 12, 14, 16],
  ['Pichari', 8, 8, 10, 12, 16, 20],
  ['San Francisco', 8, 8, 10, 12, 16, 20],
  ['Cajamarca', 8, 8, 10, 12, 14, 18],
].flatMap(([dest, ...prices]) =>
  (['envelope', 'XXS', 'XS', 'S', 'M', 'L'] as const).map((size, i) => ({
    destination: dest as string,
    package_size: size,
    price: prices[i] as number,
  })),
);

@Injectable()
export class SeedService implements OnModuleInit {
  constructor(
    @InjectRepository(PricingRate)
    private readonly pricingRepo: Repository<PricingRate>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async onModuleInit() {
    await this.seedPricing();
    await this.seedAdmin();
  }

  private async seedPricing() {
    const count = await this.pricingRepo.count();
    if (count > 0) return;
    for (const row of PRICING_SEED) {
      await this.pricingRepo.save(
        this.pricingRepo.create({
          origin: 'Lima',
          destination: row.destination,
          packageSize: row.package_size,
          price: row.price,
        }),
      );
    }
    console.log('Seed: pricing_rates cargado');
  }

  private async seedAdmin() {
    const existing = await this.userRepo.findOne({
      where: { email: 'admin@zeusexpress.pe' },
    });
    if (existing) return;
    const hash = await bcrypt.hash('admin123', 10);
    await this.userRepo.save(
      this.userRepo.create({
        email: 'admin@zeusexpress.pe',
        passwordHash: hash,
        fullName: 'Administrador',
        role: 'admin',
        userType: 'individual',
      }),
    );
    console.log('Seed: usuario admin creado (admin@zeusexpress.pe / admin123)');
  }
}
