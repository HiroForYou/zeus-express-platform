import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { PricingRate } from '../entities/pricing-rate.entity';
import { User } from '../entities/user.entity';
import { Shipment } from '../entities/shipment.entity';
import { TrackingHistory } from '../entities/tracking-history.entity';
import { PRICING_SEED } from './pricing-seed';
import { DEMO_EMAIL_DOMAIN, generateDemoShipments } from './demo-data';

const isProduction = () => process.env.NODE_ENV === 'production';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger('Seed');

  constructor(
    @InjectRepository(PricingRate)
    private readonly pricingRepo: Repository<PricingRate>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Shipment)
    private readonly shipmentRepo: Repository<Shipment>,
    @InjectRepository(TrackingHistory)
    private readonly historyRepo: Repository<TrackingHistory>,
  ) { }

  async onModuleInit() {
    await this.seedPricing();
    await this.seedAdmins();
    await this.seedDemoData();
  }

  private async seedPricing() {
    if ((await this.pricingRepo.count()) > 0) return;
    await this.pricingRepo.save(
      PRICING_SEED.map((row) =>
        this.pricingRepo.create({
          origin: 'Lima',
          destination: row.destination,
          packageSize: row.package_size,
          price: row.price,
        }),
      ),
    );
    this.logger.log('pricing_rates cargado');
  }

  /**
   * Admin accounts come from the environment so no password lives in the code:
   *   ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME     main administrator
   *   QA_ADMIN_EMAIL / QA_ADMIN_PASSWORD            extra account for testing (never in production)
   * Existing users are never overwritten.
   */
  private async seedAdmins() {
    const main = {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      name: process.env.ADMIN_NAME || 'Administrador',
    };

    if (main.email && main.password) {
      await this.ensureAdmin(main.email, main.password, main.name);
    } else if (!isProduction()) {
      // Local convenience only. Set ADMIN_EMAIL/ADMIN_PASSWORD in .env to replace it.
      await this.ensureAdmin('admin@zeusexpress.pe', 'admin123', 'Administrador');
      this.logger.warn('ADMIN_EMAIL/ADMIN_PASSWORD no definidos: se usa la cuenta de desarrollo por defecto.');
    } else {
      this.logger.warn('ADMIN_EMAIL/ADMIN_PASSWORD no definidos en producción: no se crea ningún administrador.');
    }

    const qaEmail = process.env.QA_ADMIN_EMAIL;
    const qaPassword = process.env.QA_ADMIN_PASSWORD;
    if (qaEmail && qaPassword) {
      if (isProduction()) {
        this.logger.warn('QA_ADMIN_* ignorado en producción.');
      } else {
        await this.ensureAdmin(qaEmail, qaPassword, 'Administrador QA');
      }
    }
  }

  private async ensureAdmin(email: string, password: string, fullName: string) {
    const normalized = email.trim().toLowerCase();
    if (await this.userRepo.findOne({ where: { email: normalized } })) return;
    if (password.length < 6) {
      this.logger.warn(`Contraseña demasiado corta para ${normalized}: no se crea (mínimo 6).`);
      return;
    }
    await this.userRepo.save(
      this.userRepo.create({
        email: normalized,
        passwordHash: await bcrypt.hash(password, 10),
        fullName,
        role: 'admin',
        userType: 'individual',
      }),
    );
    this.logger.log(`Administrador creado: ${normalized}`);
  }

  /**
   * Fictitious shipments for local analysis. Opt-in (SEED_DEMO_DATA=true), never in
   * production, and only when no demo rows exist yet, so restarts do not duplicate them.
   */
  private async seedDemoData() {
    if (process.env.SEED_DEMO_DATA !== 'true') return;
    if (isProduction()) {
      this.logger.warn('SEED_DEMO_DATA ignorado en producción.');
      return;
    }
    const existing = await this.shipmentRepo
      .createQueryBuilder('s')
      .where('s.senderEmail LIKE :d', { d: `%@${DEMO_EMAIL_DOMAIN}` })
      .getCount();
    if (existing > 0) return;

    const count = Math.min(500, Math.max(1, parseInt(process.env.SEED_DEMO_COUNT ?? '80', 10) || 80));
    const demo = generateDemoShipments(count);

    await this.shipmentRepo.manager.transaction(async (m) => {
      for (const d of demo) {
        // Real tracking codes created in the same session must not collide.
        if (await m.exists(Shipment, { where: { trackingCode: d.trackingCode } })) continue;
        const shipment = await m.save(
          m.create(Shipment, {
            trackingCode: d.trackingCode,
            senderName: d.senderName,
            senderDni: d.senderDni,
            senderPhone: d.senderPhone,
            senderEmail: d.senderEmail,
            originAddress: d.originAddress,
            recipientName: d.recipientName,
            recipientPhone: d.recipientPhone,
            destinationCity: d.destinationCity,
            packageSize: d.packageSize,
            packageWeight: d.packageWeight,
            packageDescription: d.packageDescription,
            price: d.price,
            status: d.status,
            currentLocation: d.currentLocation,
            etaDate: d.etaDate ? new Date(d.etaDate) : null,
            paymentStatus: d.paymentStatus,
            paymentMethod: 'cash_on_delivery',
            paymentDate: d.paymentDate,
            deliveredAt: d.deliveredAt,
            createdAt: d.createdAt,
          }),
        );
        await m.save(
          d.history.map((h) =>
            m.create(TrackingHistory, {
              shipmentId: shipment.id,
              shipmentType: 'package',
              status: h.status,
              location: h.location,
              notes: h.notes,
              createdAt: h.createdAt,
            }),
          ),
        );
      }
    });
    this.logger.log(`${demo.length} envíos ficticios cargados (dominio ${DEMO_EMAIL_DOMAIN}).`);
  }
}
