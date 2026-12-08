// Public endpoints. Mirrors the "Público" block of back/scripts/smoke.mjs plus edge cases.
import { beforeAll, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { call, createShipment, prepareDb, validShipment } from './helpers';

beforeAll(prepareDb);

describe('GET /api and /api/health', () => {
  it('root answers like the Nest AppController', async () => {
    const r = await call('GET', '/api');
    expect(r.status).toBe(200);
    expect(r.text).toBe('Zeus Express API');
  });

  it('health reports the database', async () => {
    const r = await call('GET', '/api/health');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'ok', database: 'up' });
    expect(typeof r.body.uptime_s).toBe('number');
    // Not measured from 1970 (Date.now() is 0 at module load in Workers).
    expect(r.body.uptime_s).toBeLessThan(3600);
  });

  it('unknown API route -> 404 with the error contract', async () => {
    const r = await call('GET', '/api/nope');
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ success: false, error: { code: 'NOT_FOUND', message: 'Cannot GET /api/nope' } });
  });
});

describe('pricing', () => {
  it('lists active rates grouped by destination', async () => {
    const r = await call('GET', '/api/pricing');
    expect(r.status).toBe(200);
    expect(r.body.success).toBe(true);
    expect(r.body.data).toHaveLength(22);
    const tarapoto = r.body.data.find((d: any) => d.destination === 'Tarapoto');
    expect(tarapoto.rates).toHaveLength(6);
    expect(tarapoto.rates.find((x: any) => x.size === 'M')).toEqual({ size: 'M', price: 17, weightLimit: 5 });
    expect(tarapoto.rates.find((x: any) => x.size === 'envelope').weightLimit).toBeNull();
  });

  it('includes department, province and district of each destination', async () => {
    const r = await call('GET', '/api/pricing');
    const byName = (n: string) => r.body.data.find((d: any) => d.destination === n);
    expect(byName('Tingo María')).toMatchObject({ department: 'Huánuco', province: 'Leoncio Prado', district: 'Rupa-Rupa' });
    // A town inside another district keeps its own name and shows the official district.
    expect(byName('Mantaro')).toMatchObject({ department: 'Cusco', province: 'La Convención', district: 'Pichari' });
    expect(r.body.data.every((d: any) => d.department && d.province && d.district)).toBe(true);
  });

  it('prices the new Huánuco - Ucayali and VRAEM destinations', async () => {
    const r = await call('GET', '/api/pricing');
    const price = (n: string, size: string) =>
      r.body.data.find((d: any) => d.destination === n).rates.find((x: any) => x.size === size).price;
    expect(price('Huánuco', 'M')).toBe(14);
    expect(price('Aguaytía', 'L')).toBe(18);
    expect(price('Kimbiri', 'M')).toBe(16);
    expect(price('Canayre', 'L')).toBe(22);
    expect(price('Canayre', 'S')).toBe(12);
  });

  it('filters by destination', async () => {
    const r = await call('GET', '/api/pricing?destination=Cajamarca');
    expect(r.body.data.map((d: any) => d.destination)).toEqual(['Cajamarca']);
  });

  it('lists destinations alphabetically', async () => {
    const r = await call('GET', '/api/pricing/destinations');
    expect(r.status).toBe(200);
    expect(r.body.data).toEqual([
      'Aguaytía', 'Ayacucho', 'Cajamarca', 'Canayre', 'Curimaná', 'Huanta', 'Huánuco', 'Kimbiri', 'Llochegua',
      'Mantaro', 'Neshuya', 'Pichari', 'Pucallpa', 'Samugari', 'San Alejandro', 'San Francisco', 'San Miguel',
      'Santa Rosa', 'Sivia', 'Tambo', 'Tarapoto', 'Tingo María',
    ]);
  });

  it('calculates a price and validates the weight (200, not 201)', async () => {
    let r = await call('POST', '/api/pricing/calculate', { body: { destination: 'Tarapoto', size: 'M', weight_kg: 4.5 } });
    expect(r.status).toBe(200);
    expect(r.body.data).toEqual({ price: 17, weight_valid: true, weight_limit_kg: 5 });
    r = await call('POST', '/api/pricing/calculate', { body: { destination: 'Tarapoto', size: 'M', weight_kg: 6 } });
    expect(r.body.data.weight_valid).toBe(false);
  });

  it('rejects an unknown destination or size', async () => {
    const r = await call('POST', '/api/pricing/calculate', { body: { destination: 'Lima', size: 'M', weight_kg: 1 } });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('INVALID_DESTINATION_OR_SIZE');
  });

  it('validates the calculate body', async () => {
    const r = await call('POST', '/api/pricing/calculate', { body: { destination: 'Tarapoto', size: 'M', weight_kg: '1' } });
    expect(r.status).toBe(400);
    expect(r.body.error.message).toBe('Hay datos inválidos en la solicitud.');
    expect(r.body.error.details).toContain('weight_kg must be a number conforming to the specified constraints');
  });
});

describe('POST /api/shipments/create', () => {
  it('creates a shipment with a Lima-dated sequential code', async () => {
    const r = await call('POST', '/api/shipments/create', { body: validShipment() });
    expect(r.status).toBe(201);
    expect(r.body.success).toBe(true);
    expect(r.body.message).toBe('Envío registrado exitosamente.');
    expect(r.body.data.tracking_code).toMatch(/^ZE-\d{8}-\d{3}$/);
    expect(r.body.data.price).toBe(17);

    const next = await call('POST', '/api/shipments/create', { body: validShipment() });
    const seq = (code: string) => Number(code.slice(-3));
    expect(seq(next.body.data.tracking_code)).toBe(seq(r.body.data.tracking_code) + 1);
  });

  it('rejects a weight above the size limit with a coded error', async () => {
    const r = await call('POST', '/api/shipments/create', { body: validShipment('Tarapoto', 'XS', 3) });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatchObject({ code: 'INVALID_PACKAGE_WEIGHT', field: 'package.weight' });
  });

  it('accepts a new destination', async () => {
    const r = await call('POST', '/api/shipments/create', { body: validShipment('Tingo María', 'M', 2) });
    expect(r.status).toBe(201);
    expect(r.body.data.price).toBe(14);
  });

  it('stores the shipment kind, paquete by default', async () => {
    const plain = await call('POST', '/api/shipments/create', { body: validShipment() });
    const sent = validShipment();
    (sent.package as any).kind = 'encomienda';
    const parcel = await call('POST', '/api/shipments/create', { body: sent });
    expect(parcel.status).toBe(201);
    const kind = (code: string) =>
      env.DB.prepare('SELECT shipment_kind FROM shipments WHERE tracking_code = ?').bind(code).first<string>('shipment_kind');
    expect(await kind(plain.body.data.tracking_code)).toBe('paquete');
    expect(await kind(parcel.body.data.tracking_code)).toBe('encomienda');
  });

  it('rejects an unknown shipment kind', async () => {
    const bad = validShipment();
    (bad.package as any).kind = 'pallet';
    const r = await call('POST', '/api/shipments/create', { body: bad });
    expect(r.status).toBe(400);
    expect(r.body.error.details).toContain('package.Tipo de envío no válido');
  });

  it('rejects an unknown city', async () => {
    const r = await call('POST', '/api/shipments/create', { body: validShipment('Lima') });
    expect(r.status).toBe(400);
    expect(r.body.success).toBe(false);
    expect(r.body.error.details).toContain('recipient.Ciudad destino no válida');
  });

  it('lists every invalid field in details', async () => {
    const bad = validShipment();
    bad.sender.dni = '123';
    bad.sender.phone = '812345678';
    const r = await call('POST', '/api/shipments/create', { body: bad });
    expect(r.status).toBe(400);
    expect(r.body.error.details.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects incomplete, extra-field and non-JSON bodies', async () => {
    expect((await call('POST', '/api/shipments/create', { body: { sender: {} } })).status).toBe(400);
    const extra = { ...validShipment(), admin: true };
    const r = await call('POST', '/api/shipments/create', { body: extra });
    expect(r.status).toBe(400);
    expect(r.body.error.details).toContain('property admin should not exist');
    const raw = await call('POST', '/api/shipments/create', { rawBody: '{oops' });
    expect(raw.status).toBe(400);
    expect(raw.body.success).toBe(false);
  });

  it('stores the shipment and its first history entry together', async () => {
    const { code } = await createShipment('Ayacucho', 'S', 1);
    const r = await call('GET', `/api/shipments/track/${code}`);
    expect(r.body.data.timeline).toEqual([
      expect.objectContaining({ status: 'registered', location: 'Lima - Almacén Central', notes: 'Envío registrado' }),
    ]);
  });
});

describe('GET /api/shipments/track/:code', () => {
  it('returns the public view with a masked name', async () => {
    const { code } = await createShipment();
    const r = await call('GET', `/api/shipments/track/${code.toLowerCase()}`);
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({
      tracking_code: code,
      status: 'registered',
      origin: 'Lima',
      destination: 'Tarapoto',
      recipient_name: 'María P.',
      current_location: null,
      eta_date: null,
    });
    expect(new Date(r.body.data.created_at).toISOString()).toBe(r.body.data.created_at);
  });

  it('works with seeded shipments', async () => {
    const r = await call('GET', '/api/shipments/track/ZE-20261201-001');
    expect(r.status).toBe(200);
    expect(r.body.data.status).toBe('delivered');
    expect(r.body.data.timeline.length).toBeGreaterThan(1);
  });

  it('unknown code -> 404 with code', async () => {
    const r = await call('GET', '/api/shipments/track/ze-00000000-000');
    expect(r.status).toBe(404);
    expect(r.body.error).toEqual({
      code: 'TRACKING_NOT_FOUND',
      message: 'No se encontró un envío con el código ze-00000000-000',
    });
  });
});
