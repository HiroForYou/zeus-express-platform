import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { User } from './entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { Shipment } from './entities/shipment.entity';
import { PricingRate } from './entities/pricing-rate.entity';
import { TrackingHistory } from './entities/tracking-history.entity';
import { PricingModule } from './pricing/pricing.module';
import { ShipmentsModule } from './shipments/shipments.module';
import { AdminModule } from './admin/admin.module';
import { SeedModule } from './seed/seed.module';
import { LoggerMiddleware } from './logger.middleware';
import { HealthController } from './health.controller';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

const entities = [User, RefreshToken, Shipment, PricingRate, TrackingHistory];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot(
      process.env.DB_TYPE === 'postgres'
        ? {
            type: 'postgres',
            url: process.env.DATABASE_URL,
            entities,
            synchronize: true,
            logging: process.env.NODE_ENV === 'development',
          }
        : {
            // SQLite en archivo (sql.js, sin compilación nativa). Se guarda en cada cambio.
            type: 'sqljs',
            location: process.env.SQLITE_PATH ?? 'data/zeus.sqlite',
            autoSave: true,
            entities,
            synchronize: true,
            logging: process.env.NODE_ENV === 'development',
          },
    ),
    // Global rate limit; sensitive routes tighten it with @Throttle().
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    SeedModule,
    PricingModule,
    ShipmentsModule,
    AdminModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
