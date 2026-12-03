// CORS, security headers, rate limits, configuration checks and error hygiene.
import { beforeAll, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { ADMIN_EMAIL, call, freshIp, prepareDb, validShipment } from './helpers';

beforeAll(prepareDb);

describe('CORS', () => {
  it('production without CORS_ORIGINS: no cross-origin access (same origin only)', async () => {
    const r = await call('GET', '/api/pricing', { origin: 'https://evil.example' });
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('allows only the listed origins, with credentials', async () => {
    const opts = { env: { CORS_ORIGINS: 'https://app.zeus.pe, https://admin.zeus.pe' } };
    let r = await call('GET', '/api/pricing', { ...opts, origin: 'https://admin.zeus.pe' });
    expect(r.headers.get('access-control-allow-origin')).toBe('https://admin.zeus.pe');
    expect(r.headers.get('access-control-allow-credentials')).toBe('true');
    r = await call('GET', '/api/pricing', { ...opts, origin: 'https://evil.example' });
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('answers preflight requests', async () => {
    const r = await call('OPTIONS', '/api/admin/shipments/bulk-status', {
      origin: 'https://app.zeus.pe',
      env: { CORS_ORIGINS: 'https://app.zeus.pe' },
      headers: { 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'authorization,content-type' },
    });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-methods')).toContain('PATCH');
    expect(r.headers.get('access-control-allow-headers')?.toLowerCase()).toContain('authorization');
  });

  it('development reflects any origin when no list is set', async () => {
    const r = await call('GET', '/api/pricing', { origin: 'http://localhost:5173', env: { APP_ENV: 'development' } });
    expect(r.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
  });
});

describe('security headers', () => {
  it('sets helmet-like headers on API responses', async () => {
    const r = await call('GET', '/api/health');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(r.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect(r.headers.get('content-security-policy')).toContain("default-src 'none'");
  });
});

describe('rate limits (per route and IP)', () => {
  it('login: 5 per minute', async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      statuses.push((await call('POST', '/api/admin/auth/login', { ip, body: { email: ADMIN_EMAIL, password: 'bad-password' } })).status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    const r = await call('POST', '/api/admin/auth/login', { ip, body: { email: ADMIN_EMAIL, password: 'bad-password' } });
    expect(r.status).toBe(429);
    expect(r.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(r.headers.get('retry-after')).toBe('60');
    // Another IP is not affected.
    expect((await call('POST', '/api/admin/auth/login', { body: { email: ADMIN_EMAIL, password: 'bad-password' } })).status).toBe(401);
  });

  it('create: 10 per minute', async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await call('POST', '/api/shipments/create', { ip, body: validShipment() })).status);
    expect(statuses.slice(0, 10).every((s) => s === 201)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('health is never limited', async () => {
    const ip = freshIp();
    for (let i = 0; i < 130; i++) expect((await call('GET', '/api/health', { ip })).status).toBe(200);
  });
});

describe('configuration and error hygiene', () => {
  it('refuses to run in production with a weak JWT_SECRET', async () => {
    for (const JWT_SECRET of ['short', 'your-super-secret-key-change-in-production-xxxxxxxx', '']) {
      const r = await call('GET', '/api/pricing', { env: { JWT_SECRET } });
      expect(r.status).toBe(500);
      expect(r.body.error).toEqual({ code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado. Inténtalo de nuevo.' });
    }
  });

  it('does not leak internals on unexpected errors', async () => {
    const broken = { DB: { prepare: () => { throw new Error('secret internal detail'); } } as unknown as D1Database };
    const r = await call('GET', '/api/pricing', { env: broken });
    expect(r.status).toBe(500);
    expect(r.text).not.toContain('secret internal detail');
  });

  it('health reports a degraded database', async () => {
    const broken = { DB: { prepare: () => { throw new Error('down'); } } as unknown as D1Database };
    const r = await call('GET', '/api/health', { env: broken });
    expect(r.body).toMatchObject({ status: 'degraded', database: 'down' });
  });

  it('SQL injection in filters is treated as data', async () => {
    const r = await call('GET', `/api/admin/shipments?search=${encodeURIComponent("' OR 1=1 --")}`, {
      token: (await call('POST', '/api/admin/auth/login', { body: { email: ADMIN_EMAIL, password: 'qa-password-for-tests' } })).body.data.accessToken,
    });
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveLength(0);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM shipments').first<number>('n')).toBeGreaterThan(80);
  });

  it('JWT_SECRET is never echoed by the API', async () => {
    const r = await call('GET', '/api/health');
    expect(r.text).not.toContain(env.JWT_SECRET);
  });
});
