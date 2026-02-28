import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
  ) { }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private generateRefreshToken(): string {
    return crypto.randomBytes(40).toString('hex');
  }

  async login(dto: LoginDto): Promise<{ access_token: string; refresh_token: string; user: any }> {
    const user = await this.userRepo.findOne({ where: { email: dto.email } });
    if (!user || user.role !== 'admin') {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Credenciales inválidas');

    // Generar access token
    const payload = { sub: user.id, email: user.email };
    const accessToken = this.jwtService.sign(payload);

    // Generar y almacenar refresh token
    const refreshToken = this.generateRefreshToken();
    const tokenHash = this.hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 días

    await this.refreshTokenRepo.save(
      this.refreshTokenRepo.create({
        userId: user.id,
        tokenHash,
        expiresAt,
      })
    );

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.fullName,
        user_type: user.userType,
      }
    };
  }

  async refresh(refreshToken: string): Promise<{ access_token: string }> {
    if (!refreshToken) throw new UnauthorizedException('Refresh token ausente');

    const tokenHash = this.hashToken(refreshToken);
    const tokenRecord = await this.refreshTokenRepo.findOne({
      where: { tokenHash },
      relations: ['user'],
    });

    if (!tokenRecord) throw new UnauthorizedException('Refresh token inválido');
    if (tokenRecord.revoked) throw new UnauthorizedException('Refresh token revocado');
    if (tokenRecord.expiresAt < new Date()) throw new UnauthorizedException('Refresh token expirado');
    if (!tokenRecord.user || tokenRecord.user.role !== 'admin') throw new UnauthorizedException('Usuario inválido');

    const payload = { sub: tokenRecord.user.id, email: tokenRecord.user.email };
    const accessToken = this.jwtService.sign(payload);

    return { access_token: accessToken };
  }

  async logout(refreshToken: string): Promise<void> {
    if (!refreshToken) return;
    const tokenHash = this.hashToken(refreshToken);
    const tokenRecord = await this.refreshTokenRepo.findOne({ where: { tokenHash } });
    if (tokenRecord) {
      tokenRecord.revoked = true;
      await this.refreshTokenRepo.save(tokenRecord);
    }
  }

  async validateUser(id: string): Promise<User | null> {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user || user.role !== 'admin') return null;
    return user;
  }
}
