import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import app from '../src/index';
import { hashPassword } from '../src/lib/crypto';
import type { Bindings } from '../src/env';

export const ADMIN_EMAIL = 'qa@zeusexpress.test';
export const ADMIN_PASSWORD = 'qa-password-for-tests';

let ipCounter = 0;
/** Each test gets its own client IP so per-IP rate limits do not leak between tests. */
export const freshIp = () => `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;

export interface CallOptions {
  body?: unknown;
  rawBody?: string;
  token?: string;
  cookie?: string;
  ip?: string;
  origin?: string;
  headers?: Record<string, string>;
  env?: Partial<Bindings>;
}

export async function call(method: string, path: string, opts: CallOptions = {}) {
  const headers: Record<string, string> = {
    'cf-connecting-ip': opts.ip ?? freshIp(),
    ...(opts.body !== undefined || opts.rawBody !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    ...(opts.cookie ? { Cookie: opts.cookie } : {}),
    ...(opts.origin ? { Origin: opts.origin } : {}),
    ...opts.headers,
  };
  const req = new Request(`https://zeus.test${path}`, {
    method,
    headers,
    body: opts.rawBody ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  const ctx = createExecutionContext();
  const res = await app.fetch(req, { ...env, ...opts.env } as Bindings, ctx);
  await waitOnExecutionContext(ctx);
  // ignoreBOM keeps a leading BOM visible (Response.text() would strip it).
  const text = new TextDecoder('utf-8', { fatal: false, ignoreBOM: true }).decode(await res.arrayBuffer());
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, headers: res.headers, text, body: json };
}

/** Runs the versioned seed file (one statement per line). */
export async function runSeed(): Promise<void> {
  const statements = (env.TEST_SEED_SQL as string)
    .split('\n')
    .filter((l) => l.startsWith('INSERT'))
    .map((l) => env.DB.prepare(l));
  // D1 batches are limited in size; chunk them.
  for (let i = 0; i < statements.length; i += 50) await env.DB.batch(statements.slice(i, i + 50));
}

export async function createAdmin(email = ADMIN_EMAIL, password = ADMIN_PASSWORD, role = 'admin'): Promise<string> {
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT OR IGNORE INTO users (id, email, password_hash, full_name, user_type, role)
     VALUES (?, ?, ?, 'Administrador QA', 'individual', ?)`,
  )
    .bind(id, email, await hashPassword(password), role)
    .run();
  return (await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<string>('id'))!;
}

/** Seed + admin; safe to call from several test files. */
export async function prepareDb(): Promise<void> {
  await runSeed();
  await createAdmin();
}

export async function login(email = ADMIN_EMAIL, password = ADMIN_PASSWORD) {
  const r = await call('POST', '/api/admin/auth/login', { body: { email, password } });
  if (r.status !== 201) throw new Error(`login failed: ${r.status} ${r.text}`);
  const cookie = (r.headers.getSetCookie?.() ?? []).find((c) => c.startsWith('refreshToken='));
  return { token: r.body.data.accessToken as string, cookie: cookie?.split(';')[0] ?? '', setCookie: cookie ?? '' };
}

export const validShipment = (city = 'Tarapoto', size = 'M', weight = 2.5) => ({
  sender: {
    name: 'Prueba Humo Uno',
    dni: '91234567',
    phone: '900001234',
    email: 'humo@demo.zeusexpress.test',
    address: 'Av. Prueba 123, Lima (demo)',
  },
  recipient: { name: 'María Destino Prueba', phone: '900005678', city },
  package: { size, weight, description: 'Caja de prueba' },
});

export async function createShipment(city?: string, size?: string, weight?: number) {
  const r = await call('POST', '/api/shipments/create', { body: validShipment(city, size, weight) });
  if (r.status !== 201) throw new Error(`create failed: ${r.status} ${r.text}`);
  const code = r.body.data.tracking_code as string;
  const id = (await env.DB.prepare('SELECT id FROM shipments WHERE tracking_code = ?').bind(code).first<string>('id'))!;
  return { code, id, price: r.body.data.price as number };
}
