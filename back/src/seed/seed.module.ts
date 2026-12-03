import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PricingRate } from '../entities/pricing-rate.entity';
import { User } from '../entities/user.entity';
import { Shipment } from '../entities/shipment.entity';
import { TrackingHistory } from '../entities/tracking-history.entity';
import { SeedService } from './seed.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PricingRate, User, Shipment, TrackingHistory]),
  ],
  providers: [SeedService],
})
export class SeedModule {}
