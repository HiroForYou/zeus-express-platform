// Authentication and authorization: login, JWT guard, roles, refresh cookie, logout.
import { beforeAll, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { sign } from 'hono/jwt';
import { ADMIN_EMAIL, ADMIN_PASSWORD, call, createAdmin, login, prepareDb } from './helpers';

beforeAll(prepareDb);

const ADMIN_ROUTES: Array<[string, string]> = [
  ['GET', '/api/admin/shipments'],
  ['GET', '/api/admin/shipments/export'],
  ['PATCH', '/api/admin/shipments/bulk-status'],
  ['GET', `/api/admin/shipments/${crypto.randomUUID()}`],
  ['PATCH', `/api/admin/shipments/${crypto.randomUUID()}/status`],
  ['PATCH', `/api/admin/shipments/${crypto.randomUUID()}/payment`],
  ['PATCH', `/api/admin/shipments/${crypto.randomUUID()}/cancel`],
  ['POST', `/api/admin/shipments/${crypto.randomUUID()}/notes`],
  ['GET', '/api/admin/dashboard'],
  ['GET', '/api/admin/pricing'],
  ['PATCH', `/api/admin/pricing/${crypto.randomUUID()}`],
  ['GET', '/api/admin/auth/me'],
];

describe('login', () => {
  it('returns an access token, the user and an httpOnly refresh cookie', async () => {
    const r = await call('POST', '/api/admin/auth/login', { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    expect(r.status).toBe(201);
    expect(r.body.success).toBe(true);
    expect(r.body.data.accessToken.split('.')).toHaveLength(3);
    expect(r.body.data.user).toMatchObject({ email: ADMIN_EMAIL, full_name: 'Administrador QA', user_type: 'individual' });
    const cookie = r.headers.getSetCookie().find((c) => c.startsWith('refreshToken='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Secure/i); // APP_ENV=production in tests
    expect(cookie).toMatch(/Max-Age=2592000/);
    expect(cookie).toMatch(/Path=\//);
  });

  it('omits Secure in development', async () => {
    const r = await call('POST', '/api/admin/auth/login', {
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      env: { APP_ENV: 'development' },
    });
    expect(r.headers.getSetCookie().find((c) => c.startsWith('refreshToken='))).not.toMatch(/Secure/i);
  });

  it('stores only the sha256 of the refresh token', async () => {
    const { cookie } = await login();
    const raw = cookie.split('=')[1];
    const hit = await env.DB.prepare('SELECT COUNT(*) AS n FROM refresh_tokens WHERE token_hash = ?').bind(raw).first<number>('n');
    expect(hit).toBe(0);
  });

  it('wrong password, unknown user and non-admin -> 401 with the same message', async () => {
    await createAdmin('operador@zeusexpress.test', 'operador-password', 'operator');
    for (const body of [
      { email: ADMIN_EMAIL, password: 'incorrecta-123' },
      { email: 'nadie@zeusexpress.test', password: 'whatever-123' },
      { email: 'operador@zeusexpress.test', password: 'operador-password' },
    ]) {
      const r = await call('POST', '/api/admin/auth/login', { body });
      expect(r.status).toBe(401);
      expect(r.body.error).toEqual({ code: 'UNAUTHORIZED', message: 'Credenciales inválidas' });
    }
  });

  it('validates the login body', async () => {
    const r = await call('POST', '/api/admin/auth/login', { body: { email: 'no-email', password: '1' } });
    expect(r.status).toBe(400);
    expect(r.body.error.details).toEqual(
      expect.arrayContaining(['email must be an email', 'password must be longer than or equal to 6 characters']),
    );
  });
});

describe('JWT guard', () => {
  it('every admin route requires a token', async () => {
    for (const [method, path] of ADMIN_ROUTES) {
      const r = await call(method, path, method === 'GET' ? {} : { body: {} });
      expect(r.status, `${method} ${path}`).toBe(401);
      expect(r.body.error).toEqual({ code: 'UNAUTHORIZED', message: 'Unauthorized' });
    }
  });

  it('rejects tampered, expired, wrong-secret and non-admin tokens', async () => {
    const { token } = await login();
    const userId = (await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(ADMIN_EMAIL).first<string>('id'))!;
    const operatorId = await createAdmin('operador2@zeusexpress.test', 'operador-password', 'operator');
    const now = Math.floor(Date.now() / 1000);
    const bad = [
      token.slice(0, -2) + (token.endsWith('a') ? 'bb' : 'aa'),
      await sign({ sub: userId, iat: now - 1000, exp: now - 10 }, env.JWT_SECRET, 'HS256'),
      await sign({ sub: userId, iat: now, exp: now + 60 }, 'another-secret-that-is-long-enough-1234', 'HS256'),
      await sign({ sub: operatorId, iat: now, exp: now + 60 }, env.JWT_SECRET, 'HS256'),
      await sign({ sub: crypto.randomUUID(), iat: now, exp: now + 60 }, env.JWT_SECRET, 'HS256'),
      'not-a-jwt',
    ];
    for (const t of bad) {
      expect((await call('GET', '/api/admin/dashboard', { token: t })).status).toBe(401);
    }
  });

  it('access tokens expire after 15 minutes by default', async () => {
    const { token } = await login();
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    expect(payload.exp - payload.iat).toBe(900);
    expect(payload.email).toBe(ADMIN_EMAIL);
  });

  it('me returns the admin', async () => {
    const { token } = await login();
    const r = await call('GET', '/api/admin/auth/me', { token });
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ email: ADMIN_EMAIL, full_name: 'Administrador QA', user_type: 'individual', role: 'admin' });
  });
});

describe('refresh and logout', () => {
  it('refresh with the cookie issues a new access token; logout revokes it', async () => {
    const { cookie } = await login();
    let r = await call('POST', '/api/admin/auth/refresh', { cookie });
    expect(r.status).toBe(201);
    expect(r.body.data.accessToken).toBeTruthy();
    expect((await call('GET', '/api/admin/auth/me', { token: r.body.data.accessToken })).status).toBe(200);

    r = await call('POST', '/api/admin/auth/logout', { cookie });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ success: true, message: 'Sesión cerrada' });
    expect(r.headers.getSetCookie().find((c) => c.startsWith('refreshToken='))).toMatch(/Max-Age=0/);

    r = await call('POST', '/api/admin/auth/refresh', { cookie });
    expect(r.status).toBe(401);
    expect(r.body.error.message).toBe('Refresh token revocado');
  });

  it('missing, unknown and expired refresh tokens -> 401', async () => {
    let r = await call('POST', '/api/admin/auth/refresh');
    expect(r.status).toBe(401);
    expect(r.body.error.message).toBe('No se encontró el refresh token en las cookies');

    r = await call('POST', '/api/admin/auth/refresh', { cookie: 'refreshToken=deadbeef' });
    expect(r.body.error.message).toBe('Refresh token inválido');

    const { cookie } = await login();
    await env.DB.prepare(`UPDATE refresh_tokens SET expires_at = '2000-01-01 00:00:00.000' WHERE revoked = 0`).run();
    r = await call('POST', '/api/admin/auth/refresh', { cookie });
    expect(r.body.error.message).toBe('Refresh token expirado');
  });

  it('logout without a cookie still succeeds', async () => {
    const r = await call('POST', '/api/admin/auth/logout');
    expect(r.status).toBe(201);
  });
});
