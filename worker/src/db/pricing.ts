/** Persistence for pricing_rates (D1, parameterized SQL). */
import { toDb } from '../lib/time';

export interface RateRow {
  id: string;
  origin: string;
  destination: string;
  package_size: string;
  price: number;
  active: number; // 0/1
  created_at: string;
  updated_at: string;
}

export async function listActive(db: D1Database, destination?: string): Promise<RateRow[]> {
  const stmt = destination
    ? db.prepare('SELECT * FROM pricing_rates WHERE active = 1 AND destination = ? ORDER BY destination, package_size').bind(destination)
    : db.prepare('SELECT * FROM pricing_rates WHERE active = 1 ORDER BY destination, package_size');
  return (await stmt.all<RateRow>()).results;
}

export async function listAll(db: D1Database): Promise<RateRow[]> {
  return (await db.prepare('SELECT * FROM pricing_rates ORDER BY destination ASC, package_size ASC').all<RateRow>()).results;
}

export async function destinations(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT DISTINCT destination FROM pricing_rates WHERE active = 1 ORDER BY destination ASC')
    .all<{ destination: string }>();
  return results.map((r) => r.destination);
}

export async function findActive(db: D1Database, destination: string, size: string): Promise<RateRow | null> {
  return db
    .prepare('SELECT * FROM pricing_rates WHERE destination = ? AND package_size = ? AND active = 1 LIMIT 1')
    .bind(destination, size)
    .first<RateRow>();
}

export async function findById(db: D1Database, id: string): Promise<RateRow | null> {
  return db.prepare('SELECT * FROM pricing_rates WHERE id = ?').bind(id).first<RateRow>();
}

export async function update(db: D1Database, id: string, price: number, active: boolean): Promise<void> {
  await db
    .prepare('UPDATE pricing_rates SET price = ?, active = ?, updated_at = ? WHERE id = ?')
    .bind(price, active ? 1 : 0, toDb(new Date()), id)
    .run();
}
