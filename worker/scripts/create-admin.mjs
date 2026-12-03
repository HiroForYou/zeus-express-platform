// Crea (o deja intacto si ya existe) un administrador en D1.
//
//   ADMIN_EMAIL=ana@empresa.pe ADMIN_PASSWORD='...' node scripts/create-admin.mjs --local
//   ADMIN_EMAIL=ana@empresa.pe ADMIN_PASSWORD='...' node scripts/create-admin.mjs --remote
//
// - La contraseña nunca se guarda ni se imprime: solo su hash PBKDF2-SHA256
//   (mismo formato que verifica src/lib/crypto.ts).
// - INSERT OR IGNORE por email: un usuario existente nunca se sobrescribe (igual que el seed original).
// - Las contraseñas de ejemplo del proyecto (admin123, ...) se rechazan.
// - Llama a wrangler sin shell, así ningún valor se interpreta como comando.
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const target = process.argv.includes('--remote') ? '--remote' : process.argv.includes('--local') ? '--local' : null;
if (!target) {
  console.error('Indica --local o --remote.');
  process.exit(2);
}

const email = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
const name = (process.env.ADMIN_NAME ?? 'Administrador').trim() || 'Administrador';
const minLength = target === '--remote' ? 12 : 8;
const EXAMPLES = ['admin123', 'password123', 'password', '12345678', 'qwerty123'];

if (!/^[^\s@'"]+@[^\s@'"]+\.[^\s@'"]+$/.test(email)) {
  console.error('ADMIN_EMAIL no es un correo válido.');
  process.exit(2);
}
if (password.length < minLength || EXAMPLES.includes(password.toLowerCase())) {
  console.error(`ADMIN_PASSWORD debe tener al menos ${minLength} caracteres y no ser una contraseña de ejemplo.`);
  process.exit(2);
}
if (name.length > 255) {
  console.error('ADMIN_NAME es demasiado largo.');
  process.exit(2);
}

const ITERATIONS = 100_000;
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256');
const passwordHash = `pbkdf2_sha256$${ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`;

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const now = new Date().toISOString().replace('T', ' ').replace('Z', '');
const sql =
  'INSERT OR IGNORE INTO users (id, email, password_hash, full_name, user_type, role, created_at, updated_at) ' +
  `VALUES (${q(randomUUID())}, ${q(email)}, ${q(passwordHash)}, ${q(name)}, 'individual', 'admin', ${q(now)}, ${q(now)});`;

// wrangler's package.json "exports" does not expose the bin, so point at the file.
const wranglerBin = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
// Optional `--persist-to <dir>` for a non-default local state directory.
const persistIdx = process.argv.indexOf('--persist-to');
const persist = persistIdx > 0 && target === '--local' ? ['--persist-to', process.argv[persistIdx + 1]] : [];
const res = spawnSync(process.execPath, [wranglerBin, 'd1', 'execute', 'DB', target, ...persist, '--json', '--command', sql], {
  stdio: ['inherit', 'pipe', 'inherit'],
  encoding: 'utf8',
});
if (res.status !== 0) {
  console.error('wrangler d1 execute falló.');
  process.exit(res.status ?? 1);
}
let changes = 0;
try {
  changes = JSON.parse(res.stdout).reduce((n, r) => n + (r?.meta?.changes ?? 0), 0);
} catch {
  console.error('No se pudo leer la respuesta de wrangler:', res.stdout);
  process.exit(1);
}
console.log(changes > 0 ? `Administrador creado: ${email}` : `Ya existía un usuario con ${email}; no se modificó.`);
