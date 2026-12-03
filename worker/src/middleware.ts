import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv, Bindings } from './env';
import { HttpError } from './lib/errors';
import { UUID_RE, validate, type Schema } from './lib/validation';
import { authenticate } from './services/auth';

type Limiter = keyof Pick<Bindings, 'RL_GLOBAL' | 'RL_LOGIN' | 'RL_CREATE' | 'RL_TRACK'>;

export const clientIp = (c: Context) =>
  c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

/**
 * Per-route, per-IP limit, like @nestjs/throttler (which keyed by handler + IP).
 * Backed by the Workers Rate Limiting binding: 60 s windows, counted per Cloudflare location.
 */
export function throttle(route: string, limiter: Limiter = 'RL_GLOBAL'): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const { success } = await c.env[limiter].limit({ key: `${route}:${clientIp(c)}` });
    if (!success) {
      c.header('Retry-After', '60');
      throw new HttpError(429, 'ThrottlerException: Too Many Requests');
    }
    await next();
  };
}

/** JwtAuthGuard equivalent: stores the admin on the context. */
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('admin', await authenticate(c.env, c.req.header('Authorization')));
  await next();
};

/** ParseUUIDPipe equivalent for the `:id` param. */
export const uuidParam: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!UUID_RE.test(c.req.param('id') ?? '')) {
    throw new HttpError(400, 'Validation failed (uuid is expected)');
  }
  await next();
};

/** Parses the JSON body (missing body = {}) and validates it. */
export async function body<T>(c: Context, schema: Schema): Promise<T> {
  const text = await c.req.text();
  let parsed: unknown = {};
  if (text.trim()) {
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new HttpError(400, 'El cuerpo de la solicitud no es un JSON válido.');
    }
  }
  return validate<T>(schema, parsed);
}

/** Validates the query string. With repeated keys the first value wins. */
export function query<T>(c: Context, schema: Schema): T {
  return validate<T>(schema, c.req.query());
}
