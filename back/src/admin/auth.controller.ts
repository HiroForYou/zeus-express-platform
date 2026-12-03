import { Controller, Post, Get, Body, Req, Res, UseGuards, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { CurrentAdmin } from './current-admin.decorator';
import { User } from '../entities/user.entity';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@ApiTags('Auth')
@Controller('admin/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  // Brute-force protection: 5 attempts per minute per IP.
  @Throttle({ default: { limit: Number(process.env.THROTTLE_LOGIN_LIMIT ?? 5), ttl: 60_000 } })
  @Post('login')
  @ApiOperation({ summary: 'Iniciar sesión como administrador' })
  @ApiResponse({ status: 201, description: 'Token JWT retornado correctamente y refresh token en cookie.' })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas.' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const data = await this.authService.login(dto);

    // Setear la cookie
    res.cookie('refreshToken', data.refresh_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 días
    });

    return {
      success: true,
      data: {
        accessToken: data.access_token,
        user: data.user,
      }
    };
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refrescar el token de acceso' })
  @ApiResponse({ status: 201, description: 'Nuevo Access Token generado.' })
  @ApiResponse({ status: 401, description: 'Refresh token ausente o inválido.' })
  async refresh(@Req() req: Request) {
    const refreshToken = req.cookies['refreshToken'];
    if (!refreshToken) throw new UnauthorizedException('No se encontró el refresh token en las cookies');

    const data = await this.authService.refresh(refreshToken);
    return {
      success: true,
      data: {
        accessToken: data.access_token,
      }
    };
  }

  @Post('logout')
  @ApiOperation({ summary: 'Cerrar sesión' })
  @ApiResponse({ status: 201, description: 'Sesión cerrada correctamente.' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies['refreshToken'];
    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }

    // Limpiar cookie
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });

    return { success: true, message: 'Sesión cerrada' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('jwt')
  @ApiOperation({ summary: 'Obtener información del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Datos del usuario.' })
  @ApiResponse({ status: 401, description: 'Token ausente o inválido.' })
  async getMe(@CurrentAdmin() user: User) {
    // JwtStrategy.validate() already loaded and checked the admin; req.user is the User entity.

    return {
      success: true,
      data: {
        id: user.id,
        email: user.email,
        full_name: user.fullName,
        user_type: user.userType,
        role: user.role,
      }
    };
  }
}
