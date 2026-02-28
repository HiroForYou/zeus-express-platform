import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PricingRate } from '../entities/pricing-rate.entity';
import { User } from '../entities/user.entity';
import { SeedService } from './seed.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PricingRate, User]),
  ],
  providers: [SeedService],
})
export class SeedModule {}
