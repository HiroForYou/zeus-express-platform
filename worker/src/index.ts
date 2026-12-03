/**
 * Zeus Express API on Cloudflare Workers (Hono + D1).
 *
 * Static assets (the React build) are served by Workers Static Assets; only /api/*
 * reaches this code (see run_worker_first in wrangler.jsonc). Unknown non-API paths
 * fall back to index.html so React Router handles them on reload.
 */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { isProduction, type AppEnv, type Bindings } from './env';
import { HttpError, errorBody, handleError } from './lib/errors';
import { adminRoutes } from './routes/admin';
import { authRoutes } from './routes/auth';
import { publicRoutes } from './routes/public';

/** Same rule the Nest bootstrap enforced: never sign tokens with a guessable key. */
function configProblem(env: Bindings): string | null {
  const secret = env.JWT_SECRET ?? '';
  if (!secret) return 'JWT_SECRET no está definido.';
  if (isProduction(env) && (secret.length < 32 || /change-in-production|zeus-dev-secret|your-super-secret/.test(secret))) {
    return 'JWT_SECRET debe definirse con al menos 32 caracteres en producción.';
  }
  return null;
}

const allowedOrigins = (env: Bindings) =>
  (env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);

const app = new Hono<AppEnv>();

app.onError(handleError);

app.use('/api/*', async (c, next) => {
  const problem = configProblem(c.env);
  if (problem) {
    console.error(`Configuración inválida: ${problem}`);
    throw new Error(problem); // rendered as a generic 500, the reason stays in the logs
  }
  await next();
});

// helmet equivalent. CSP only in production, as before.
app.use('/api/*', async (c, next) =>
  secureHeaders({
    crossOriginResourcePolicy: 'cross-origin',
    contentSecurityPolicy: isProduction(c.env)
      ? { defaultSrc: ["'none'"], frameAncestors: ["'none'"] }
      : undefined,
  })(c, next),
);

// The front is served from the same origin, so browsers need no CORS for it.
// CORS_ORIGINS adds extra allowed callers; in development any origin is reflected.
app.use('/api/*', async (c, next) => {
  const list = allowedOrigins(c.env);
  const dev = !isProduction(c.env);
  return cors({
    origin: (origin) => (list.includes(origin) ? origin : dev && !list.length ? origin : null),
    credentials: true,
    allowMethods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'],
  })(c, next);
});

app.use('/api/*', async (c, next) => {
  const start = Date.now();
  await next();
  console.log(
    `${c.req.method} ${new URL(c.req.url).pathname} ${c.res.status} — ${Date.now() - start}ms | ` +
      `IP: ${c.req.header('cf-connecting-ip') ?? '-'} | UA: ${c.req.header('user-agent') ?? '-'}`,
  );
});

app.route('/api', publicRoutes);
app.route('/api/admin/auth', authRoutes);
app.route('/api/admin', adminRoutes);

// Same 404 body Nest produced for unknown API routes.
app.all('/api/*', (c) => {
  const err = new HttpError(404, `Cannot ${c.req.method} ${new URL(c.req.url).pathname}`);
  return c.json(errorBody(err), 404);
});

// Anything else: static assets (with SPA fallback configured in wrangler.jsonc).
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
