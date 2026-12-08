// Migrations and seed: schema, constraints, relations and idempotency.
import { beforeAll, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { runSeed } from './helpers';

const count = (table: string) => env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<number>('n');

beforeAll(runSeed);

describe('migrations', () => {
  it('create the five original tables and the indexes', async () => {
    const { results } = await env.DB.prepare(
      `SELECT name, type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations'`,
    ).all<{ name: string; type: string }>();
    const names = results.map((r) => r.name);
    for (const t of ['users', 'refresh_tokens', 'shipments', 'pricing_rates', 'tracking_history']) expect(names).toContain(t);
    expect(names).toContain('idx_refresh_tokens_hash');
    expect(names).toContain('idx_tracking_history_shipment');
  });

  it('keep UNIQUE constraints', async () => {
    const row = await env.DB.prepare('SELECT * FROM shipments LIMIT 1').first<Record<string, unknown>>();
    await expect(
      env.DB.prepare('INSERT INTO shipments (id, tracking_code, sender_name, sender_phone, origin_address, recipient_name, recipient_phone, destination_city, package_size, package_weight, price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), row!.tracking_code, 'x', 'x', 'x', 'x', 'x', 'x', 'M', 1, 1)
        .run(),
    ).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it('enforce the refresh_tokens -> users foreign key with cascade', async () => {
    await expect(
      env.DB.prepare(`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, '2099-01-01 00:00:00.000')`)
        .bind(crypto.randomUUID(), crypto.randomUUID(), 'h-' + crypto.randomUUID())
        .run(),
    ).rejects.toThrow(/FOREIGN KEY/);

    const uid = crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO users (id, email, password_hash, full_name) VALUES (?, ?, 'x', 'Tmp')`).bind(uid, `${uid}@t.test`),
      env.DB.prepare(`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, '2099-01-01 00:00:00.000')`).bind(crypto.randomUUID(), uid, 'h-' + uid),
    ]);
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(uid).run();
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM refresh_tokens WHERE user_id = ?').bind(uid).first<number>('n')).toBe(0);
  });

  it('apply the original defaults', async () => {
    const id = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO pricing_rates (id, destination, package_size, price) VALUES (?, 'X', 'M', 1)`).bind(id).run();
    const r = await env.DB.prepare('SELECT origin, active, created_at FROM pricing_rates WHERE id = ?').bind(id).first<any>();
    expect(r.origin).toBe('Lima');
    expect(r.active).toBe(1);
    expect(r.created_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/);
    await env.DB.prepare('DELETE FROM pricing_rates WHERE id = ?').bind(id).run();
  });
});

// 36 rates from the seed (6 MVP destinations) + 96 from migration 0003 (16 new destinations).
const RATES = 132;

describe('seed', () => {
  it('imports the MVP data from back/data/zeus.sqlite', async () => {
    expect(await count('pricing_rates')).toBe(RATES);
    expect(await count('shipments')).toBe(81);
    expect(await count('tracking_history')).toBe(243);
  });

  it('does not import users or sessions (no example credentials)', async () => {
    expect(await count('users')).toBe(0);
    expect(await count('refresh_tokens')).toBe(0);
  });

  it('keeps every history row linked to a shipment', async () => {
    const orphans = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM tracking_history h LEFT JOIN shipments s ON s.id = h.shipment_id WHERE s.id IS NULL',
    ).first<number>('n');
    expect(orphans).toBe(0);
  });

  it('is idempotent and keeps later changes', async () => {
    await env.DB.prepare(`UPDATE pricing_rates SET price = 99 WHERE destination = 'Tarapoto' AND package_size = 'L'`).run();
    await runSeed();
    await runSeed();
    expect(await count('pricing_rates')).toBe(RATES);
    expect(await count('shipments')).toBe(81);
    expect(await count('tracking_history')).toBe(243);
    const price = await env.DB.prepare(`SELECT price FROM pricing_rates WHERE destination = 'Tarapoto' AND package_size = 'L'`).first<number>('price');
    expect(price).toBe(99);
  });
});
