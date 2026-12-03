/** /api/admin/auth. Port of back/src/admin/auth.controller.ts. */
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { isProduction, type AppEnv } from '../env';
import { unauthorized } from '../lib/errors';
import { body, requireAdmin, throttle } from '../middleware';
import { loginSchema, type LoginInput } from '../schemas';
import * as auth from '../services/auth';

const COOKIE = 'refreshToken';

const cookieOptions = (c: Context<AppEnv>) => ({
  httpOnly: true,
  secure: isProduction(c.env),
  sameSite: 'Strict' as const,
  path: '/',
});

export const authRoutes = new Hono<AppEnv>();

// Brute-force protection: 5 attempts per minute per IP.
authRoutes.post('/login', throttle('auth.login', 'RL_LOGIN'), async (c) => {
  const dto = await body<LoginInput>(c, loginSchema);
  const data = await auth.login(c.env, dto);
  setCookie(c, COOKIE, data.refresh_token, {
    ...cookieOptions(c),
    maxAge: auth.REFRESH_TTL_DAYS * 24 * 60 * 60,
    expires: new Date(Date.now() + auth.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000),
  });
  return c.json({ success: true, data: { accessToken: data.access_token, user: data.user } }, 201);
});

authRoutes.post('/refresh', throttle('auth.refresh'), async (c) => {
  const token = getCookie(c, COOKIE);
  if (!token) throw unauthorized('No se encontró el refresh token en las cookies');
  const data = await auth.refresh(c.env, token);
  return c.json({ success: true, data: { accessToken: data.access_token } }, 201);
});

authRoutes.post('/logout', throttle('auth.logout'), async (c) => {
  const token = getCookie(c, COOKIE);
  if (token) await auth.logout(c.env, token);
  deleteCookie(c, COOKIE, cookieOptions(c));
  return c.json({ success: true, message: 'Sesión cerrada' }, 201);
});

authRoutes.get('/me', throttle('auth.me'), requireAdmin, (c) => {
  const user = c.get('admin');
  return c.json({
    success: true,
    data: { id: user.id, email: user.email, full_name: user.fullName, user_type: user.userType, role: user.role },
  });
});
