/** Persistence for users and refresh_tokens (D1, parameterized SQL). */
import { toDb } from '../lib/time';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  dni: string | null;
  phone: string | null;
  user_type: string;
  role: string;
  created_at: string;
  updated_at: string;
}

export interface RefreshTokenWithUser {
  id: string;
  revoked: number;
  expires_at: string;
  user_id: string;
  user_email: string | null;
  user_role: string | null;
}

export async function findByEmail(db: D1Database, email: string): Promise<UserRow | null> {
  return db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>();
}

export async function findById(db: D1Database, id: string): Promise<UserRow | null> {
  return db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
}

export async function emailsByIds(db: D1Database, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { results } = await db
    .prepare(`SELECT id, email FROM users WHERE id IN (${ids.map(() => '?').join(', ')})`)
    .bind(...ids)
    .all<{ id: string; email: string }>();
  return new Map(results.map((u) => [u.id, u.email]));
}

export async function insertRefreshToken(db: D1Database, userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
  await db
    .prepare('INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, revoked, created_at) VALUES (?, ?, ?, ?, 0, ?)')
    .bind(crypto.randomUUID(), userId, tokenHash, toDb(expiresAt), toDb(new Date()))
    .run();
}

export async function findRefreshToken(db: D1Database, tokenHash: string): Promise<RefreshTokenWithUser | null> {
  return db
    .prepare(
      `SELECT t.id, t.revoked, t.expires_at, t.user_id, u.email AS user_email, u.role AS user_role
       FROM refresh_tokens t LEFT JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ?`,
    )
    .bind(tokenHash)
    .first<RefreshTokenWithUser>();
}

export async function revokeRefreshToken(db: D1Database, tokenHash: string): Promise<void> {
  await db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?').bind(tokenHash).run();
}
