// Admin endpoints: listing, export, lifecycle, payments, notes, bulk, dashboard, pricing.
// Mirrors the admin blocks of back/scripts/smoke.mjs.
import { beforeAll, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { ADMIN_EMAIL, call, createShipment, login, prepareDb } from './helpers';

let token = '';
const get = (path: string) => call('GET', path, { token });
const patch = (path: string, body: unknown) => call('PATCH', path, { token, body });

beforeAll(async () => {
  await prepareDb();
  token = (await login()).token;
});

describe('GET /api/admin/shipments', () => {
  it('paginates with meta', async () => {
    const r = await get('/api/admin/shipments?limit=10&page=1');
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveLength(10);
    expect(r.body.meta.total).toBeGreaterThanOrEqual(81);
    expect(r.body.meta).toMatchObject({ page: 1, limit: 10 });
    expect(r.body.meta.total_pages).toBe(Math.ceil(r.body.meta.total / 10));
    expect(Object.keys(r.body.data[0]).sort()).toEqual(
      ['created_at', 'destination_city', 'id', 'package_size', 'package_weight', 'payment_status', 'price',
        'recipient_name', 'sender_name', 'status', 'tracking_code'].sort(),
    );
  });

  it('defaults to 20 per page, newest first', async () => {
    const r = await get('/api/admin/shipments');
    expect(r.body.data).toHaveLength(20);
    const dates = r.body.data.map((s: any) => s.created_at);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('filters by status, payment and destination', async () => {
    let r = await get('/api/admin/shipments?status=delivered&limit=100');
    expect(r.body.data.length).toBeGreaterThan(0);
    expect(r.body.data.every((s: any) => s.status === 'delivered')).toBe(true);
    r = await get('/api/admin/shipments?payment_status=paid&destination=Ayacucho&limit=100');
    expect(r.body.data.every((s: any) => s.payment_status === 'paid' && s.destination_city === 'Ayacucho')).toBe(true);
  });

  it('filters by Lima date range', async () => {
    // ZE-20261201-001 was created 2026-12-01T01:15Z, which is still Nov 30 in Lima.
    let r = await get('/api/admin/shipments?from=2026-11-30&to=2026-11-30&limit=100');
    expect(r.status).toBe(200);
    expect(r.body.data.some((s: any) => s.tracking_code === 'ZE-20261201-001')).toBe(true);
    const start = Date.parse('2026-11-30T05:00:00.000Z');
    const end = Date.parse('2026-12-01T04:59:59.999Z');
    expect(r.body.data.every((s: any) => Date.parse(s.created_at) >= start && Date.parse(s.created_at) <= end)).toBe(true);
    r = await get('/api/admin/shipments?from=2026-12-01&to=2026-12-01&limit=100');
    expect(r.body.data.some((s: any) => s.tracking_code === 'ZE-20261201-001')).toBe(false);
  });

  it('searches by code, name, DNI and phone; escapes LIKE wildcards', async () => {
    const { code } = await createShipment();
    let r = await get(`/api/admin/shipments?search=${code}`);
    expect(r.body.data).toHaveLength(1);
    expect(r.body.data[0].tracking_code).toBe(code);
    r = await get(`/api/admin/shipments?search=${encodeURIComponent('María')}`);
    expect(r.body.data.length).toBeGreaterThanOrEqual(1);
    r = await get('/api/admin/shipments?search=93381937');
    expect(r.body.data.map((s: any) => s.tracking_code)).toContain('ZE-20261129-001');
    r = await get('/api/admin/shipments?search=100%25');
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveLength(0);
  });

  it('sorts by price ascending', async () => {
    const r = await get('/api/admin/shipments?sort=price&order=ASC&limit=5');
    expect(r.body.data.every((s: any, i: number, a: any[]) => i === 0 || a[i - 1].price <= s.price)).toBe(true);
  });

  it('validates the query', async () => {
    expect((await get('/api/admin/shipments?sort=password')).status).toBe(400);
    expect((await get('/api/admin/shipments?from=2026-13-99x')).status).toBe(400);
    expect((await get('/api/admin/shipments?limit=1000')).status).toBe(400);
    expect((await get('/api/admin/shipments?page=0')).status).toBe(400);
    const r = await get('/api/admin/shipments?hack=1');
    expect(r.status).toBe(400);
    expect(r.body.error.details).toEqual(['property hack should not exist']);
  });
});

describe('GET /api/admin/shipments/export', () => {
  it('returns a CSV with BOM, headers and filename', async () => {
    const r = await get('/api/admin/shipments/export?status=delivered');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/^text\/csv/);
    expect(r.headers.get('content-disposition')).toMatch(/^attachment; filename="envios-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(r.text.charCodeAt(0)).toBe(0xfeff);
    const lines = r.text.slice(1).split('\r\n');
    expect(lines[0]).toBe('Código,Fecha (Lima),Remitente,DNI remitente,Celular remitente,Destinatario,Celular destinatario,Destino,Tipo,Tamaño,Peso (kg),Precio (S/),Estado,Pago');
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.slice(1).every((l) => l.split(',')[12] === 'delivered')).toBe(true); // "Estado" column
  });
});

describe('GET /api/admin/shipments/:id', () => {
  it('rejects a non-UUID id', async () => {
    const r = await get('/api/admin/shipments/no-es-uuid');
    expect(r.status).toBe(400);
    expect(r.body.error).toEqual({ code: 'BAD_REQUEST', message: 'Validation failed (uuid is expected)' });
  });

  it('404 for an unknown id', async () => {
    const r = await get(`/api/admin/shipments/${crypto.randomUUID()}`);
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('SHIPMENT_NOT_FOUND');
  });

  it('returns the seeded detail with ISO dates', async () => {
    const r = await get('/api/admin/shipments/ff37dea3-5dc8-454a-a1fa-bd53ffa28133');
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({
      tracking_code: 'ZE-20261201-001',
      status: 'delivered',
      payment_status: 'paid',
      payment_date: '2026-12-02T21:15:31.887Z',
      delivered_at: '2026-12-02T21:15:31.887Z',
      created_at: '2026-12-01T01:15:31.887Z',
      updated_at: '2026-12-03T03:49:19.000Z',
      weight_limit: 2,
      eta_date: '2026-12-01',
    });
  });
});

describe('shipment lifecycle', () => {
  it('runs the full flow with transitions, notes and payments', async () => {
    const { code, id } = await createShipment();

    let r = await patch(`/api/admin/shipments/${id}/status`, { status: 'delivered' });
    expect(r.status).toBe(400);
    expect(r.body.error).toEqual({
      code: 'INVALID_STATUS_TRANSITION',
      message: 'No se puede pasar de "registered" a "delivered".',
      field: 'status',
    });

    r = await patch(`/api/admin/shipments/${id}/status`, { status: 'in_transit', location: 'Lima - Salida a ruta', eta_date: '2026-12-31' });
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ tracking_code: code, status: 'in_transit' });
    expect(new Date(r.body.data.updated_at).toISOString()).toBe(r.body.data.updated_at);

    expect((await patch(`/api/admin/shipments/${id}/status`, { status: 'in_transit', eta_date: 'mañana' })).status).toBe(400);

    r = await patch(`/api/admin/shipments/${id}/cancel`, { reason: 'Ya no se puede cancelar' });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('CANNOT_CANCEL');

    r = await call('POST', `/api/admin/shipments/${id}/notes`, { token, body: { note: 'Cliente pidió llamar antes de entregar.' } });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ success: true, message: 'Nota agregada.' });

    r = await patch(`/api/admin/shipments/${id}/payment`, { payment_status: 'refunded' });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('INVALID_PAYMENT_TRANSITION');

    r = await call('GET', `/api/shipments/track/${code}`);
    expect(JSON.stringify(r.body)).not.toContain('llamar antes');
    expect(r.body.data.eta_date).toBe('2026-12-31');

    expect((await patch(`/api/admin/shipments/${id}/status`, { status: 'arrived' })).status).toBe(200);
    r = await call('GET', `/api/shipments/track/${code}`);
    expect(r.body.data.current_location).toBe('Almacén Tarapoto');
    expect((await patch(`/api/admin/shipments/${id}/status`, { status: 'delivered' })).status).toBe(200);
    expect((await patch(`/api/admin/shipments/${id}/status`, { status: 'in_transit' })).status).toBe(400);

    r = await patch(`/api/admin/shipments/${id}/payment`, { payment_status: 'paid', notes: 'Efectivo recibido' });
    expect(r.status).toBe(200);
    expect(r.body.message).toBe('Estado de pago actualizado correctamente.');
    expect(r.body.data.payment_status).toBe('paid');
    expect(new Date(r.body.data.payment_date).toISOString()).toBe(r.body.data.payment_date);

    expect((await patch(`/api/admin/shipments/${id}/payment`, { payment_status: 'cod' })).status).toBe(400);

    r = await get(`/api/admin/shipments/${id}`);
    const det = r.body.data;
    expect(det.history.length).toBeGreaterThanOrEqual(6);
    expect(det.history.some((h: any) => h.actor === ADMIN_EMAIL)).toBe(true);
    expect(det.history[0]).toMatchObject({ status: 'registered', actor: null, internal: false });
    expect(det.history.some((h: any) => h.internal && /^Pago: cod → paid\. Efectivo recibido$/.test(h.notes))).toBe(true);
    expect(det.history.some((h: any) => h.internal && h.notes === 'Cliente pidió llamar antes de entregar.')).toBe(true);
    expect(det.delivered_at).toBeTruthy();
    expect(det.payment_date).toBeTruthy();
    expect(det.current_location).toBe('Tarapoto');
  });

  it('cancels a registered shipment; afterwards only refunds are allowed', async () => {
    const { id } = await createShipment('Cajamarca', 'S', 1);
    let r = await patch(`/api/admin/shipments/${id}/cancel`, { reason: 'Error en la dirección' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ success: true, message: 'Envío cancelado correctamente.', data: { status: 'cancelled' } });
    r = await patch(`/api/admin/shipments/${id}/payment`, { payment_status: 'paid' });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('SHIPMENT_CANCELLED');
    expect((await patch(`/api/admin/shipments/${id}/cancel`, { reason: 'abc' })).status).toBe(400);
  });

  it('bulk status validates each shipment on its own', async () => {
    const a = await createShipment('Pucallpa', 'XS', 0.3);
    const b = await createShipment('Ayacucho', 'XS', 0.3);
    const c = await createShipment('Cajamarca', 'S', 1);
    await patch(`/api/admin/shipments/${c.id}/cancel`, { reason: 'Prueba de cancelación' });

    const r = await patch('/api/admin/shipments/bulk-status', { ids: [a.id, b.id, c.id, a.id], status: 'in_transit', location: 'Lima - Salida a ruta' });
    expect(r.status).toBe(200);
    expect(r.body.data.updated).toEqual([a.id, b.id]);
    expect(r.body.data.failed).toEqual([{ id: c.id, reason: 'No se puede pasar de "cancelled" a "in_transit".' }]);

    expect((await patch('/api/admin/shipments/bulk-status', { ids: [], status: 'in_transit' })).status).toBe(400);
    expect((await patch('/api/admin/shipments/bulk-status', { ids: ['x'], status: 'in_transit' })).status).toBe(400);
  });

  it('writes the actor id in tracking_history', async () => {
    const { id } = await createShipment();
    await patch(`/api/admin/shipments/${id}/status`, { status: 'in_transit' });
    const row = await env.DB.prepare(
      `SELECT h.changed_by, u.email FROM tracking_history h JOIN users u ON u.id = h.changed_by
       WHERE h.shipment_id = ? AND h.status = 'in_transit'`,
    ).bind(id).first<{ email: string }>();
    expect(row?.email).toBe(ADMIN_EMAIL);
  });
});

describe('GET /api/admin/dashboard', () => {
  it('returns consistent metrics', async () => {
    const r = await get('/api/admin/dashboard');
    expect(r.status).toBe(200);
    const d = r.body.data;
    expect(d.series).toHaveLength(14);
    expect(d.totals.shipments).toBe(Object.values(d.totals.by_status).reduce((a: number, b: any) => a + b, 0));
    expect(d.top_destinations.length).toBeGreaterThan(0);
    expect(d.top_destinations.length).toBeLessThanOrEqual(6);
    expect(Array.isArray(d.late)).toBe(true);
    expect(d.recent).toHaveLength(8);
    expect(typeof d.revenue.collected).toBe('number');
    expect(typeof d.revenue.to_collect).toBe('number');
    expect(d.registered_today).toBeGreaterThan(0); // this file created shipments today
  });
});

describe('admin pricing', () => {
  it('lists all 132 rates and updates price/active', async () => {
    let r = await get('/api/admin/pricing');
    expect(r.status).toBe(200);
    expect(r.body.data).toHaveLength(132); // 22 destinations x 6 sizes
    const rate = r.body.data.find((x: any) => x.destination === 'Pichari' && x.size === 'M');
    expect(rate).toMatchObject({ price: 16, active: true });

    r = await patch(`/api/admin/pricing/${rate.id}`, { price: 18.5 });
    expect(r.status).toBe(200);
    expect(r.body.data).toEqual({ id: rate.id, price: 18.5, active: true });
    expect((await createShipment('Pichari', 'M', 1)).price).toBe(18.5);

    expect((await patch(`/api/admin/pricing/${rate.id}`, { price: -3 })).status).toBe(400);
    expect((await patch(`/api/admin/pricing/${rate.id}`, { active: 'no' })).status).toBe(400);

    await patch(`/api/admin/pricing/${rate.id}`, { active: false });
    r = await call('POST', '/api/shipments/create', {
      body: { sender: { name: 'Prueba Humo', dni: '91234567', phone: '900001234', email: 'h@demo.zeusexpress.test', address: 'Av. Prueba 123, Lima' }, recipient: { name: 'Ana Ruiz', phone: '900005678', city: 'Pichari' }, package: { size: 'M', weight: 1 } },
    });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('INVALID_DESTINATION_OR_SIZE');
    expect((await call('GET', '/api/pricing?destination=Pichari')).body.data[0].rates.some((x: any) => x.size === 'M')).toBe(false);

    r = await patch(`/api/admin/pricing/${rate.id}`, { price: 16, active: true });
    expect(r.body.data).toEqual({ id: rate.id, price: 16, active: true });
  });

  it('404 for an unknown rate', async () => {
    const r = await patch(`/api/admin/pricing/${crypto.randomUUID()}`, { price: 10 });
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('RATE_NOT_FOUND');
  });
});
