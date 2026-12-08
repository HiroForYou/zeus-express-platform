// Recorre el flujo completo contra una API en marcha (por defecto `wrangler dev`).
//   BASE_URL=http://localhost:8787 pnpm smoke
// Usa QA_ADMIN_EMAIL / QA_ADMIN_PASSWORD (del entorno o de worker/.env): un administrador existente.
// ATENCIÓN: crea envíos reales y cambia una tarifa (la restaura al final). Apúntalo a una base de pruebas.
import { readFileSync } from 'node:fs';

try {
  for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
} catch { /* sin .env */ }

const BASE = process.env.BASE_URL ?? 'http://localhost:8787';
const EMAIL = process.env.QA_ADMIN_EMAIL;
const PASSWORD = process.env.QA_ADMIN_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.error('Define QA_ADMIN_EMAIL y QA_ADMIN_PASSWORD.');
  process.exit(2);
}

let token = '';
let failed = 0;
const results = [];

async function call(method, path, body, { auth = true, raw = false } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) return res;
  const json = await res.json().catch(() => null);
  return { status: res.status, body: json };
}

function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  if (!cond) failed++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${cond ? '' : `  -> ${detail}`}`);
}

const validShipment = (city = 'Tarapoto', size = 'M', weight = 2.5) => ({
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

// ── Público ────────────────────────────────────────────────────────────────
let r = await call('GET', '/health', null, { auth: false });
check('health ok', r.status === 200 && r.body.database === 'up', JSON.stringify(r.body));

r = await call('GET', '/pricing', null, { auth: false });
check('tarifas públicas: 6 destinos', r.status === 200 && r.body.data.length === 6, JSON.stringify(r.body).slice(0, 120));

r = await call('POST', '/shipments/create', validShipment(), { auth: false });
check('crear envío válido -> 201', r.status === 201 && /^ZE-\d{8}-\d{3}$/.test(r.body?.data?.tracking_code), JSON.stringify(r.body));
const code = r.body?.data?.tracking_code;
check('precio Tarapoto M = 17', r.body?.data?.price === 17, String(r.body?.data?.price));

r = await call('POST', '/shipments/create', validShipment('Tarapoto', 'XS', 3), { auth: false });
check('peso sobre el límite -> 400 con code', r.status === 400 && r.body?.error?.code === 'INVALID_PACKAGE_WEIGHT', JSON.stringify(r.body));

r = await call('POST', '/shipments/create', validShipment('Lima'), { auth: false });
check('ciudad inválida -> 400 con detalle', r.status === 400 && r.body?.success === false, JSON.stringify(r.body));

const bad = validShipment();
bad.sender.dni = '123';
bad.sender.phone = '812345678';
r = await call('POST', '/shipments/create', bad, { auth: false });
check('DNI/celular inválidos -> 400 con details', r.status === 400 && Array.isArray(r.body?.error?.details) && r.body.error.details.length >= 2, JSON.stringify(r.body));

r = await call('POST', '/shipments/create', { sender: {} }, { auth: false });
check('body incompleto -> 400', r.status === 400, JSON.stringify(r.body));

r = await call('GET', `/shipments/track/${code}`, null, { auth: false });
check('rastrear envío creado', r.status === 200 && r.body.data.status === 'registered', JSON.stringify(r.body));
check('nombre del destinatario enmascarado', r.body?.data?.recipient_name === 'María P.', r.body?.data?.recipient_name);

r = await call('GET', '/shipments/track/ze-00000000-000', null, { auth: false });
check('código inexistente -> 404 con code', r.status === 404 && r.body?.error?.code === 'TRACKING_NOT_FOUND', JSON.stringify(r.body));

// ── Seguridad ──────────────────────────────────────────────────────────────
r = await call('GET', '/admin/shipments', null, { auth: false });
check('admin sin token -> 401', r.status === 401);

r = await call('POST', '/admin/auth/login', { email: EMAIL, password: 'incorrecta-123' }, { auth: false });
check('login con clave mala -> 401', r.status === 401, JSON.stringify(r.body));

r = await call('POST', '/admin/auth/login', { email: EMAIL, password: PASSWORD }, { auth: false });
check('login QA -> token', r.status === 201 && !!r.body?.data?.accessToken, JSON.stringify(r.body));
token = r.body?.data?.accessToken ?? '';

// ── Admin: lectura ─────────────────────────────────────────────────────────
r = await call('GET', '/admin/dashboard');
const d = r.body?.data;
check('dashboard: estructura', r.status === 200 && d && Array.isArray(d.series) && d.series.length === 14 && d.revenue && d.totals, JSON.stringify(r.body).slice(0, 160));
check('dashboard: total = suma por estado', d && d.totals.shipments === Object.values(d.totals.by_status).reduce((a, b) => a + b, 0));
check('dashboard: hay retrasos y destinos top', d && Array.isArray(d.late) && d.top_destinations.length > 0, JSON.stringify(d?.late?.length));

r = await call('GET', '/admin/shipments?limit=10&page=1');
check('listado paginado', r.status === 200 && r.body.data.length === 10 && r.body.meta.total >= 80 && r.body.meta.total_pages >= 8, JSON.stringify(r.body?.meta));

r = await call('GET', '/admin/shipments?status=delivered&limit=100');
check('filtro status=delivered', r.status === 200 && r.body.data.length > 0 && r.body.data.every((s) => s.status === 'delivered'));

r = await call('GET', `/admin/shipments?search=${code}`);
check('búsqueda por código', r.status === 200 && r.body.data.length === 1 && r.body.data[0].tracking_code === code);

r = await call('GET', '/admin/shipments?search=María');
check('búsqueda por nombre del destinatario', r.status === 200 && r.body.data.length >= 1);

r = await call('GET', '/admin/shipments?search=100%25');
check('búsqueda con % no rompe', r.status === 200);

r = await call('GET', '/admin/shipments?sort=price&order=ASC&limit=5');
check('orden por precio ascendente', r.status === 200 && r.body.data.every((s, i, a) => i === 0 || a[i - 1].price <= s.price));

r = await call('GET', '/admin/shipments?sort=password');
check('sort fuera de la lista -> 400', r.status === 400);

r = await call('GET', '/admin/shipments?from=2026-13-99x');
check('fecha inválida -> 400', r.status === 400);

r = await call('GET', '/admin/shipments?limit=1000');
check('limit > 100 -> 400', r.status === 400);

r = await call('GET', '/admin/shipments/no-es-uuid');
check('id no UUID -> 400', r.status === 400);

const csvRes = await call('GET', '/admin/shipments/export?status=delivered', null, { raw: true });
const csv = await csvRes.text();
check('export CSV', csvRes.status === 200 && (csvRes.headers.get('content-type') ?? '').startsWith('text/csv') && csv.split('\r\n').length > 5, csv.slice(0, 80));

// ── Admin: ciclo de vida del envío creado ─────────────────────────────────
r = await call('GET', `/admin/shipments?search=${code}`);
const id = r.body.data[0].id;

r = await call('PATCH', `/admin/shipments/${id}/status`, { status: 'delivered' });
check('saltar registered->delivered -> 400', r.status === 400 && r.body?.error?.code === 'INVALID_STATUS_TRANSITION', JSON.stringify(r.body));

r = await call('PATCH', `/admin/shipments/${id}/status`, { status: 'in_transit', location: 'Lima - Salida a ruta', eta_date: '2026-12-31' });
check('registered->in_transit', r.status === 200 && r.body.data.status === 'in_transit', JSON.stringify(r.body));

r = await call('PATCH', `/admin/shipments/${id}/status`, { status: 'in_transit', eta_date: 'mañana' });
check('eta_date inválida -> 400', r.status === 400);

r = await call('PATCH', `/admin/shipments/${id}/cancel`, { reason: 'Ya no se puede cancelar' });
check('cancelar envío en tránsito -> 400', r.status === 400 && r.body?.error?.code === 'CANNOT_CANCEL', JSON.stringify(r.body));

r = await call('POST', `/admin/shipments/${id}/notes`, { note: 'Cliente pidió llamar antes de entregar.' });
check('nota interna', r.status === 201, JSON.stringify(r.body));

r = await call('PATCH', `/admin/shipments/${id}/payment`, { payment_status: 'refunded' });
check('reembolsar un cod -> 400', r.status === 400 && r.body?.error?.code === 'INVALID_PAYMENT_TRANSITION', JSON.stringify(r.body));

r = await call('GET', `/shipments/track/${code}`, null, { auth: false });
check('el rastreo público no muestra notas internas', r.status === 200 && !JSON.stringify(r.body).includes('llamar antes'), JSON.stringify(r.body.data?.timeline));

r = await call('PATCH', `/admin/shipments/${id}/status`, { status: 'arrived', location: 'Almacén Tarapoto' });
check('in_transit->arrived', r.status === 200);
r = await call('PATCH', `/admin/shipments/${id}/status`, { status: 'delivered' });
check('arrived->delivered', r.status === 200);
r = await call('PATCH', `/admin/shipments/${id}/status`, { status: 'in_transit' });
check('delivered->in_transit -> 400', r.status === 400);

r = await call('PATCH', `/admin/shipments/${id}/payment`, { payment_status: 'paid', notes: 'Efectivo recibido' });
check('cobrar contra entrega (cod->paid)', r.status === 200 && r.body.data.payment_status === 'paid', JSON.stringify(r.body));
r = await call('PATCH', `/admin/shipments/${id}/payment`, { payment_status: 'cod' });
check('paid->cod -> 400', r.status === 400);

r = await call('GET', `/admin/shipments/${id}`);
const det = r.body?.data;
check('detalle con historial y autor', r.status === 200 && det.history.length >= 6 && det.history.some((h) => h.actor === EMAIL), JSON.stringify(det?.history?.map((h) => [h.status, h.actor, h.internal])));
check('detalle: notas internas marcadas', det.history.some((h) => h.internal && /Pago/.test(h.notes)) && det.history.some((h) => h.internal && /llamar antes/.test(h.notes)));
check('detalle: entregado con fecha y pago', !!det.delivered_at && !!det.payment_date && det.current_location === 'Tarapoto', JSON.stringify([det.delivered_at, det.payment_date, det.current_location]));

// Cancelación sobre un envío nuevo
r = await call('POST', '/shipments/create', validShipment('Cajamarca', 'S', 1), { auth: false });
const code2 = r.body?.data?.tracking_code;
r = await call('GET', `/admin/shipments?search=${code2}`);
const id2 = r.body.data[0].id;
r = await call('PATCH', `/admin/shipments/${id2}/cancel`, { reason: 'Error en la dirección' });
check('cancelar envío registrado', r.status === 200 && r.body.data.status === 'cancelled', JSON.stringify(r.body));
r = await call('PATCH', `/admin/shipments/${id2}/payment`, { payment_status: 'paid' });
check('cobrar un envío cancelado -> 400', r.status === 400 && r.body?.error?.code === 'SHIPMENT_CANCELLED', JSON.stringify(r.body));

// Cambio masivo: 2 válidos + 1 inválido (el cancelado)
const batch = [];
for (const c of ['Pucallpa', 'Ayacucho']) {
  const created = await call('POST', '/shipments/create', validShipment(c, 'XS', 0.3), { auth: false });
  const found = await call('GET', `/admin/shipments?search=${created.body.data.tracking_code}`);
  batch.push(found.body.data[0].id);
}
r = await call('PATCH', '/admin/shipments/bulk-status', { ids: [...batch, id2], status: 'in_transit', location: 'Lima - Salida a ruta' });
check('masivo: 2 actualizados y 1 rechazado', r.status === 200 && r.body.data.updated.length === 2 && r.body.data.failed.length === 1, JSON.stringify(r.body));
r = await call('PATCH', '/admin/shipments/bulk-status', { ids: [], status: 'in_transit' });
check('masivo sin ids -> 400', r.status === 400);

// ── Tarifas ────────────────────────────────────────────────────────────────
r = await call('GET', '/admin/pricing');
check('tarifas admin: 132', r.status === 200 && r.body.data.length === 132, String(r.body?.data?.length));
const rate = r.body.data.find((x) => x.destination === 'Pichari' && x.size === 'M');
r = await call('PATCH', `/admin/pricing/${rate.id}`, { price: 18.5 });
check('cambiar precio', r.status === 200 && r.body.data.price === 18.5, JSON.stringify(r.body));
r = await call('POST', '/shipments/create', validShipment('Pichari', 'M', 1), { auth: false });
check('el nuevo precio se aplica a nuevos envíos', r.body?.data?.price === 18.5, JSON.stringify(r.body));
r = await call('PATCH', `/admin/pricing/${rate.id}`, { price: -3 });
check('precio negativo -> 400', r.status === 400);
r = await call('PATCH', `/admin/pricing/${rate.id}`, { active: false });
r = await call('POST', '/shipments/create', validShipment('Pichari', 'M', 1), { auth: false });
check('tarifa desactivada bloquea envíos', r.status === 400 && r.body?.error?.code === 'INVALID_DESTINATION_OR_SIZE', JSON.stringify(r.body));
await call('PATCH', `/admin/pricing/${rate.id}`, { price: 16, active: true }); // restaura

// ── Refresh de sesión ─────────────────────────────────────────────────────
r = await call('GET', '/admin/auth/me');
check('me', r.status === 200 && r.body.data.email === EMAIL);

// Renovación de sesión con la cookie httpOnly y cierre de sesión
const loginRes = await call('POST', '/admin/auth/login', { email: EMAIL, password: PASSWORD }, { auth: false, raw: true });
const cookie = (loginRes.headers.getSetCookie?.() ?? []).find((c) => c.startsWith('refreshToken='));
check('login entrega cookie httpOnly', !!cookie && /HttpOnly/i.test(cookie), String(cookie));
const refreshCookie = cookie?.split(';')[0] ?? '';
let rr = await fetch(`${BASE}/api/admin/auth/refresh`, { method: 'POST', headers: { Cookie: refreshCookie } });
const refreshed = await rr.json();
check('refresh con cookie -> nuevo token', rr.status === 201 && !!refreshed?.data?.accessToken, JSON.stringify(refreshed));
rr = await fetch(`${BASE}/api/admin/auth/logout`, { method: 'POST', headers: { Cookie: refreshCookie } });
check('logout', rr.status === 201);
rr = await fetch(`${BASE}/api/admin/auth/refresh`, { method: 'POST', headers: { Cookie: refreshCookie } });
check('refresh tras logout -> 401', rr.status === 401);
rr = await fetch(`${BASE}/api/admin/auth/refresh`, { method: 'POST' });
check('refresh sin cookie -> 401', rr.status === 401);

console.log(`\n${results.length - failed}/${results.length} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
