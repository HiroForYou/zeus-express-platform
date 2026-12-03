/** Admin authentication. Port of back/src/admin/auth.service.ts + jwt.strategy.ts. */
import { sign, verify } from 'hono/jwt';
import * as users from '../db/users';
import { unauthorized } from '../lib/errors';
import { randomHex, sha256Hex, verifyPassword } from '../lib/crypto';
import { fromDb } from '../lib/time';
import type { AdminUser, Bindings } from '../env';
import type { LoginInput } from '../schemas';

const DEFAULT_ACCESS_TTL_S = 15 * 60; // original: expiresIn '15m'
export const REFRESH_TTL_DAYS = 30;

function accessTtl(env: Bindings): number {
  const n = Number(env.JWT_EXPIRES_IN);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_ACCESS_TTL_S;
}

async function signAccessToken(env: Bindings, user: { id: string; email: string }): Promise<string> {
  const iat = Math.floor(Date.now() / 1000);
  return sign({ sub: user.id, email: user.email, iat, exp: iat + accessTtl(env) }, env.JWT_SECRET, 'HS256');
}

export async function login(env: Bindings, dto: LoginInput) {
  const user = await users.findByEmail(env.DB, dto.email);
  if (!user || user.role !== 'admin') throw unauthorized('Credenciales inválidas');
  if (!(await verifyPassword(dto.password, user.password_hash))) throw unauthorized('Credenciales inválidas');

  const accessToken = await signAccessToken(env, user);
  const refreshToken = randomHex(40);
  const expiresAt = new Date();
  expiresAt.setUTCDate(expiresAt.getUTCDate() + REFRESH_TTL_DAYS);
  await users.insertRefreshToken(env.DB, user.id, await sha256Hex(refreshToken), expiresAt);

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    user: { id: user.id, email: user.email, full_name: user.full_name, user_type: user.user_type },
  };
}

export async function refresh(env: Bindings, refreshToken: string): Promise<{ access_token: string }> {
  if (!refreshToken) throw unauthorized('Refresh token ausente');
  const record = await users.findRefreshToken(env.DB, await sha256Hex(refreshToken));
  if (!record) throw unauthorized('Refresh token inválido');
  if (record.revoked) throw unauthorized('Refresh token revocado');
  if (fromDb(record.expires_at) < new Date()) throw unauthorized('Refresh token expirado');
  if (!record.user_email || record.user_role !== 'admin') throw unauthorized('Usuario inválido');
  return { access_token: await signAccessToken(env, { id: record.user_id, email: record.user_email }) };
}

export async function logout(env: Bindings, refreshToken: string): Promise<void> {
  if (!refreshToken) return;
  await users.revokeRefreshToken(env.DB, await sha256Hex(refreshToken));
}

/** Verifies a Bearer token and loads the admin. Any failure is a plain 401 "Unauthorized", like passport-jwt. */
export async function authenticate(env: Bindings, authorization: string | undefined): Promise<AdminUser> {
  const match = /^Bearer\s+(\S+)$/i.exec(authorization ?? '');
  if (!match) throw unauthorized();
  let payload: Record<string, unknown>;
  try {
    payload = (await verify(match[1], env.JWT_SECRET, 'HS256')) as Record<string, unknown>;
  } catch {
    throw unauthorized();
  }
  if (typeof payload.sub !== 'string') throw unauthorized();
  const user = await users.findById(env.DB, payload.sub);
  if (!user || user.role !== 'admin') throw unauthorized();
  return { id: user.id, email: user.email, fullName: user.full_name, userType: user.user_type, role: user.role };
}
