// Compares the original NestJS API with the Worker, side by side, on the same seed data.
//
//   node scripts/parity.mjs
//
// 1. Starts the Nest back (port 3100) on a COPY of back/data/zeus.sqlite.
// 2. Starts `wrangler dev` (port 8788) with an isolated local D1 (.wrangler/parity),
//    migrated and seeded from seed/seed.sql.
// 3. Sends the same requests to both and diffs status codes and JSON bodies
//    (volatile fields such as tokens and uptime are normalized).
// 4. Runs back/scripts/smoke.mjs against both.
// Writes parity-report.txt and exits 1 if anything differs.
//
// Requires: back/node_modules installed, front/dist built.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const here = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(here, '..');
const back = resolve(repo, 'back');
// wrangler's package.json "exports" does not expose the bin, so point at the file.
const wranglerBin = resolve(here, 'node_modules/wrangler/bin/wrangler.js');
const nestBin = resolve(back, 'node_modules/@nestjs/cli/bin/nest.js');

const NEST = 'http://localhost:3100';
const WORKER = 'http://localhost:8788';
const QA_EMAIL = 'parity-qa@zeusexpress.test';
const QA_PASSWORD = `parity-${randomBytes(9).toString('base64url')}`;
const persist = resolve(here, '.wrangler/parity');
const report = [];
const log = (...a) => { const line = a.join(' '); report.push(line); console.log(line); };

// ── Setup ──────────────────────────────────────────────────────────────────
if (!existsSync(resolve(repo, 'front/dist/index.html'))) throw new Error('Build the front first (pnpm build:front).');
if (!existsSync(nestBin)) throw new Error('Install back dependencies first (pnpm --dir back install).');

const parityDb = resolve(back, 'data/zeus.parity.sqlite');
copyFileSync(resolve(back, 'data/zeus.sqlite'), parityDb);
rmSync(persist, { recursive: true, force: true });

const wr = (...args) => {
  const r = spawnSync(process.execPath, [wranglerBin, ...args], { cwd: here, encoding: 'utf8', env: { ...process.env, CI: '1' } });
  if (r.status !== 0) throw new Error(`wrangler ${args.join(' ')} failed:\n${r.stdout}\n${r.stderr}`);
};
wr('d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', persist);
wr('d1', 'execute', 'DB', '--local', '--persist-to', persist, '--file', 'seed/seed.sql');
{
  const r = spawnSync(process.execPath, ['scripts/create-admin.mjs', '--local', '--persist-to', persist], {
    cwd: here, encoding: 'utf8', env: { ...process.env, ADMIN_EMAIL: QA_EMAIL, ADMIN_PASSWORD: QA_PASSWORD, ADMIN_NAME: 'Administrador QA' },
  });
  if (r.status !== 0) throw new Error(`create-admin failed:\n${r.stdout}\n${r.stderr}`);
}

const children = [];
function start(name, cmd, args, opts) {
  const p = spawn(cmd, args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  children.push({ name, p, out: () => out });
  return p;
}
function stopAll() {
  for (const { p } of children) {
    if (p.exitCode !== null) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F']);
    else p.kill('SIGTERM');
  }
}
process.on('exit', stopAll);

const jwt = randomBytes(48).toString('base64url');
start('nest', process.execPath, [nestBin, 'start'], {
  cwd: back,
  env: {
    ...process.env, NODE_ENV: 'development', PORT: '3100', SQLITE_PATH: 'data/zeus.parity.sqlite', JWT_SECRET: jwt,
    QA_ADMIN_EMAIL: QA_EMAIL, QA_ADMIN_PASSWORD: QA_PASSWORD, THROTTLE_LOGIN_LIMIT: '50', THROTTLE_CREATE_LIMIT: '50',
    SEED_DEMO_DATA: 'false',
  },
});
start('worker', process.execPath, [wranglerBin, 'dev', '--port', '8788', '--persist-to', persist,
  '--var', 'APP_ENV:development', '--var', `JWT_SECRET:${jwt}`, '--show-interactive-dev-session=false'], { cwd: here });

async function waitFor(url, ms = 180_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { if ((await fetch(url)).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  for (const c of children) console.error(`--- ${c.name} output ---\n${c.out().slice(-3000)}`);
  throw new Error(`timeout waiting for ${url}`);
}
await Promise.all([waitFor(`${NEST}/api/health`), waitFor(`${WORKER}/api/health`)]);
log('Both APIs are up.');

// ── Side-by-side comparison (read-only or rejected requests, before any data changes) ──
let ip = 0;
async function req(base, method, path, { body, token, raw } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // Distinct "client" per request so per-IP limits do not interfere (Nest ignores it).
      'cf-connecting-ip': `10.1.${Math.floor(++ip / 250)}.${ip % 250}`,
    },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await res.arrayBuffer());
  let json; try { json = JSON.parse(text); } catch { json = undefined; }
  return { status: res.status, json, text, type: res.headers.get('content-type') ?? '' };
}

function normalize(v) {
  if (Array.isArray(v)) return v.map(normalize);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      if (k === 'uptime_s' || k === 'accessToken') { out[k] = '<volatile>'; continue; }
      out[k] = normalize(val);
    }
    return out;
  }
  return v;
}
const sortDetails = (j) => {
  if (j?.error?.details) j.error.details = [...j.error.details].sort();
  return j;
};

let diffs = 0;
async function compare(label, method, path, opts = {}, { tokens } = {}) {
  const [a, b] = await Promise.all([
    req(NEST, method, path, { ...opts, token: tokens?.nest }),
    req(WORKER, method, path, { ...opts, token: tokens?.worker }),
  ]);
  const ja = JSON.stringify(sortDetails(normalize(a.json ?? a.text)));
  const jb = JSON.stringify(sortDetails(normalize(b.json ?? b.text)));
  const same = a.status === b.status && ja === jb && a.type.split(';')[0] === b.type.split(';')[0];
  if (same) {
    log(`SAME  ${a.status} ${label}`);
  } else {
    diffs++;
    log(`DIFF  ${label}\n   nest   ${a.status} ${a.type} ${ja.slice(0, 600)}\n   worker ${b.status} ${b.type} ${jb.slice(0, 600)}`);
  }
}

const SEEDED_ID = 'ff37dea3-5dc8-454a-a1fa-bd53ffa28133'; // ZE-20261201-001, delivered + paid
const valid = { sender: { name: 'Prueba Humo Uno', dni: '91234567', phone: '900001234', email: 'humo@demo.zeusexpress.test', address: 'Av. Prueba 123, Lima (demo)' }, recipient: { name: 'María Destino Prueba', phone: '900005678', city: 'Tarapoto' }, package: { size: 'M', weight: 2.5 } };
const bad = structuredClone(valid); bad.sender.dni = '123'; bad.sender.phone = '812345678';

await compare('GET /api', 'GET', '/api');
await compare('GET /api/health', 'GET', '/api/health');
await compare('GET /api/pricing', 'GET', '/api/pricing');
await compare('GET /api/pricing?destination=Tarapoto', 'GET', '/api/pricing?destination=Tarapoto');
await compare('GET /api/pricing/destinations', 'GET', '/api/pricing/destinations');
await compare('calculate ok', 'POST', '/api/pricing/calculate', { body: { destination: 'Tarapoto', size: 'M', weight_kg: 4.5 } });
await compare('calculate overweight', 'POST', '/api/pricing/calculate', { body: { destination: 'Tarapoto', size: 'XS', weight_kg: 4.5 } });
await compare('calculate unknown size', 'POST', '/api/pricing/calculate', { body: { destination: 'Tarapoto', size: 'XL', weight_kg: 1 } });
await compare('calculate bad destination', 'POST', '/api/pricing/calculate', { body: { destination: 'Lima', size: 'M', weight_kg: 1 } });
await compare('calculate invalid body', 'POST', '/api/pricing/calculate', { body: { destination: 1, weight_kg: '1', extra: true } });
await compare('track seeded', 'GET', '/api/shipments/track/ZE-20261201-001');
await compare('track seeded lowercase', 'GET', '/api/shipments/track/ze-20261129-001');
await compare('track unknown', 'GET', '/api/shipments/track/ze-00000000-000');
await compare('create overweight', 'POST', '/api/shipments/create', { body: { ...valid, package: { size: 'XS', weight: 3 } } });
await compare('create bad city', 'POST', '/api/shipments/create', { body: { ...valid, recipient: { ...valid.recipient, city: 'Lima' } } });
await compare('create bad dni/phone', 'POST', '/api/shipments/create', { body: bad });
await compare('create empty body', 'POST', '/api/shipments/create', { body: {} });
await compare('create partial sender', 'POST', '/api/shipments/create', { body: { sender: {} } });
await compare('create extra field', 'POST', '/api/shipments/create', { body: { ...valid, admin: true } });
await compare('admin without token', 'GET', '/api/admin/shipments');
await compare('admin bad token', 'GET', '/api/admin/dashboard', { token: 'x.y.z' });
await compare('me without token', 'GET', '/api/admin/auth/me');
await compare('login bad password', 'POST', '/api/admin/auth/login', { body: { email: QA_EMAIL, password: 'incorrecta-123' } });
await compare('login unknown user', 'POST', '/api/admin/auth/login', { body: { email: 'nadie@zeusexpress.test', password: 'whatever-123' } });
await compare('login invalid body', 'POST', '/api/admin/auth/login', { body: { email: 'no-email', password: '1' } });
await compare('refresh without cookie', 'POST', '/api/admin/auth/refresh');
await compare('logout without cookie', 'POST', '/api/admin/auth/logout');
await compare('unknown route', 'GET', '/api/nope');

const loginA = await req(NEST, 'POST', '/api/admin/auth/login', { body: { email: QA_EMAIL, password: QA_PASSWORD } });
const loginB = await req(WORKER, 'POST', '/api/admin/auth/login', { body: { email: QA_EMAIL, password: QA_PASSWORD } });
if (loginA.status !== 201 || loginB.status !== 201) throw new Error(`login failed: nest ${loginA.status} ${loginA.text} / worker ${loginB.status} ${loginB.text}`);
const strip = (j) => ({ ...j, data: { ...j.data, accessToken: '<volatile>', user: { ...j.data.user, id: '<id>' } } });
if (JSON.stringify(strip(loginA.json)) === JSON.stringify(strip(loginB.json))) log('SAME  201 login ok (body shape)');
else { diffs++; log(`DIFF  login ok\n   nest   ${JSON.stringify(strip(loginA.json))}\n   worker ${JSON.stringify(strip(loginB.json))}`); }
const tokens = { tokens: { nest: loginA.json.data.accessToken, worker: loginB.json.data.accessToken } };

await compare('list default', 'GET', '/api/admin/shipments', {}, tokens);
await compare('list page 2 limit 10', 'GET', '/api/admin/shipments?limit=10&page=2', {}, tokens);
await compare('list delivered', 'GET', '/api/admin/shipments?status=delivered&limit=100', {}, tokens);
await compare('list paid Ayacucho', 'GET', '/api/admin/shipments?payment_status=paid&destination=Ayacucho', {}, tokens);
await compare('list Lima day', 'GET', '/api/admin/shipments?from=2026-11-30&to=2026-11-30&limit=100', {}, tokens);
await compare('list search name', 'GET', `/api/admin/shipments?search=${encodeURIComponent('María')}&limit=100`, {}, tokens);
await compare('list search dni', 'GET', '/api/admin/shipments?search=93381937', {}, tokens);
await compare('list search %', 'GET', '/api/admin/shipments?search=100%25', {}, tokens);
await compare('list sort price asc', 'GET', '/api/admin/shipments?sort=price&order=ASC&limit=15', {}, tokens);
await compare('list sort destination', 'GET', '/api/admin/shipments?sort=destination&limit=15', {}, tokens);
await compare('list bad sort', 'GET', '/api/admin/shipments?sort=password', {}, tokens);
await compare('list bad date', 'GET', '/api/admin/shipments?from=2026-13-99x', {}, tokens);
await compare('list limit 1000', 'GET', '/api/admin/shipments?limit=1000', {}, tokens);
await compare('list page abc', 'GET', '/api/admin/shipments?page=abc', {}, tokens);
await compare('list unknown param', 'GET', '/api/admin/shipments?hack=1', {}, tokens);
await compare('export delivered', 'GET', '/api/admin/shipments/export?status=delivered', {}, tokens);
await compare('detail seeded', 'GET', `/api/admin/shipments/${SEEDED_ID}`, {}, tokens);
await compare('detail non-uuid', 'GET', '/api/admin/shipments/no-es-uuid', {}, tokens);
await compare('detail unknown', 'GET', '/api/admin/shipments/00000000-0000-4000-8000-000000000000', {}, tokens);
await compare('status invalid transition', 'PATCH', `/api/admin/shipments/${SEEDED_ID}/status`, { body: { status: 'in_transit' } }, tokens);
await compare('status invalid body', 'PATCH', `/api/admin/shipments/${SEEDED_ID}/status`, { body: { status: 'lost', eta_date: 'mañana' } }, tokens);
await compare('payment invalid transition', 'PATCH', `/api/admin/shipments/${SEEDED_ID}/payment`, { body: { payment_status: 'cod' } }, tokens);
await compare('cancel delivered', 'PATCH', `/api/admin/shipments/${SEEDED_ID}/cancel`, { body: { reason: 'Prueba de paridad' } }, tokens);
await compare('cancel short reason', 'PATCH', `/api/admin/shipments/${SEEDED_ID}/cancel`, { body: { reason: 'x' } }, tokens);
await compare('note too short', 'POST', `/api/admin/shipments/${SEEDED_ID}/notes`, { body: { note: 'x' } }, tokens);
await compare('bulk empty', 'PATCH', '/api/admin/shipments/bulk-status', { body: { ids: [], status: 'in_transit' } }, tokens);
await compare('bulk bad ids', 'PATCH', '/api/admin/shipments/bulk-status', { body: { ids: ['x'], status: 'in_transit' } }, tokens);
await compare('bulk seeded (rejected each)', 'PATCH', '/api/admin/shipments/bulk-status', { body: { ids: [SEEDED_ID], status: 'in_transit' } }, tokens);
await compare('dashboard', 'GET', '/api/admin/dashboard', {}, tokens);
await compare('admin pricing', 'GET', '/api/admin/pricing', {}, tokens);
await compare('pricing negative', 'PATCH', '/api/admin/pricing/00000000-0000-4000-8000-000000000000', { body: { price: -3 } }, tokens);
await compare('pricing unknown', 'PATCH', '/api/admin/pricing/00000000-0000-4000-8000-000000000000', { body: { price: 10 } }, tokens);
{
  // The QA admin is created separately on each side, so only its id differs.
  const [a, b] = await Promise.all([
    req(NEST, 'GET', '/api/admin/auth/me', { token: tokens.tokens.nest }),
    req(WORKER, 'GET', '/api/admin/auth/me', { token: tokens.tokens.worker }),
  ]);
  const noId = (j) => JSON.stringify({ ...j, data: { ...j?.data, id: '<id>' } });
  if (a.status === b.status && noId(a.json) === noId(b.json)) log(`SAME  ${a.status} me (id masked)`);
  else { diffs++; log(`DIFF  me\n   nest   ${a.status} ${noId(a.json)}\n   worker ${b.status} ${noId(b.json)}`); }
}

// ── Full smoke flow against both ──────────────────────────────────────────
// Async on purpose: spawnSync would block this event loop, the servers' stdout pipes
// would fill up and both APIs would hang on their next log line.
function runSmoke(base) {
  return new Promise((done) => {
    const p = spawn(process.execPath, [resolve(back, 'scripts/smoke.mjs')], {
      env: { ...process.env, BASE_URL: base, QA_ADMIN_EMAIL: QA_EMAIL, QA_ADMIN_PASSWORD: QA_PASSWORD },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => p.kill(), 120_000);
    p.on('close', (code) => { clearTimeout(timer); done({ code, out }); });
  });
}
for (const [name, base] of [['nest', NEST], ['worker', WORKER]]) {
  const r = await runSmoke(base);
  const summary = (r.out.match(/\d+\/\d+ comprobaciones correctas/) ?? ['(no summary)'])[0];
  log(`\nsmoke.mjs vs ${name}: ${summary}`);
  for (const line of r.out.split(/\r?\n/).filter((l) => l.startsWith('FAIL'))) log(`   ${line}`);
  if (r.code !== 0) diffs++;
}

log(`\n${diffs === 0 ? 'PARITY OK' : `${diffs} difference(s)`}`);
writeFileSync(resolve(here, 'parity-report.txt'), report.join('\n') + '\n', 'utf8');
stopAll();
rmSync(parityDb, { force: true });
process.exit(diffs ? 1 : 0);
