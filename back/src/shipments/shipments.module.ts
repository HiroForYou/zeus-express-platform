import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Shipment } from '../entities/shipment.entity';
import { TrackingHistory } from '../entities/tracking-history.entity';
import { PricingModule } from '../pricing/pricing.module';
import { ShipmentsService } from './shipments.service';
import { ShipmentsController } from './shipments.controller';
import { ShipmentsStatsService } from './shipments-stats.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Shipment, TrackingHistory]),
    PricingModule,
  ],
  controllers: [ShipmentsController],
  providers: [ShipmentsService, ShipmentsStatsService],
  exports: [ShipmentsService, ShipmentsStatsService],
})
export class ShipmentsModule {}
