import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../entities/user.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { ShipmentsModule } from '../shipments/shipments.module';
import { PricingModule } from '../pricing/pricing.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { AdminController } from './admin.controller';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, RefreshToken]),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'zeus-dev-secret'),
        signOptions: { expiresIn: '15m' },
      }),
    }),
    ShipmentsModule,
    PricingModule,
  ],
  controllers: [AuthController, AdminController],
  providers: [AuthService, JwtStrategy],
})
export class AdminModule { }

