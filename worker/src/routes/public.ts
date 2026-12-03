/** Public endpoints: app, health, pricing and shipments controllers. */
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { body, throttle } from '../middleware';
import { calculatePriceSchema, createShipmentSchema, type CalculatePriceInput, type CreateShipmentInput } from '../schemas';
import * as pricing from '../services/pricing';
import * as shipments from '../services/shipments';

// Set on the first request: Workers freeze Date.now() at 0 during module load.
let startedAt: number | undefined;

export const publicRoutes = new Hono<AppEnv>();

// AppController
publicRoutes.get('/', throttle('app.root'), (c) => c.html('Zeus Express API'));

// HealthController (no rate limit, like @SkipThrottle)
publicRoutes.get('/health', async (c) => {
  startedAt ??= Date.now();
  let database: 'up' | 'down' = 'up';
  try {
    await c.env.DB.prepare('SELECT 1').first();
  } catch {
    database = 'down';
  }
  return c.json({
    status: database === 'up' ? 'ok' : 'degraded',
    database,
    // Workers have no long-lived process: this is the age of the current isolate.
    uptime_s: Math.round((Date.now() - startedAt) / 1000),
  });
});

// PricingController
publicRoutes.get('/pricing', throttle('pricing.list'), async (c) => {
  // `size` was accepted but ignored by the original controller; kept that way.
  const data = await pricing.getRatesByDestination(c.env.DB, c.req.query('destination') || undefined);
  return c.json({ success: true, data });
});

publicRoutes.get('/pricing/destinations', throttle('pricing.destinations'), async (c) =>
  c.json({ success: true, data: await pricing.getDestinations(c.env.DB) }),
);

publicRoutes.post('/pricing/calculate', throttle('pricing.calculate'), async (c) => {
  const dto = await body<CalculatePriceInput>(c, calculatePriceSchema);
  return c.json({ success: true, data: await pricing.calculatePrice(c.env.DB, dto) }, 200);
});

// ShipmentsController
publicRoutes.post('/shipments/create', throttle('shipments.create', 'RL_CREATE'), async (c) => {
  const dto = await body<CreateShipmentInput>(c, createShipmentSchema);
  const data = await shipments.create(c.env.DB, dto);
  return c.json({ success: true, data, message: 'Envío registrado exitosamente.' }, 201);
});

// Codes are sequential, so slow down enumeration.
publicRoutes.get('/shipments/track/:tracking_code', throttle('shipments.track', 'RL_TRACK'), async (c) => {
  const data = await shipments.track(c.env.DB, c.req.param('tracking_code'));
  return c.json({ success: true, data });
});
