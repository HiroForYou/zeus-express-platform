// Crea (o deja intacto si ya existe) un administrador en D1.
//
//   ADMIN_EMAIL=ana@empresa.pe ADMIN_PASSWORD='...' node scripts/create-admin.mjs --local
//   ADMIN_EMAIL=ana@empresa.pe ADMIN_PASSWORD='...' node scripts/create-admin.mjs --remote
//
// Add --reset to change the password of an admin that already exists (pnpm admin:reset:local).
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

function run(statement) {
  const res = spawnSync(process.execPath, [wranglerBin, 'd1', 'execute', 'DB', target, ...persist, '--json', '--command', statement], {
    stdio: ['inherit', 'pipe', 'inherit'],
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    console.error('wrangler d1 execute falló.');
    process.exit(res.status ?? 1);
  }
  try {
    return JSON.parse(res.stdout);
  } catch {
    console.error('No se pudo leer la respuesta de wrangler:', res.stdout);
    process.exit(1);
  }
}

// Local D1 does not report `meta.changes` in the --json output (it only has `duration`), so counting changes
// always said "already existed". Existence is checked with a SELECT before and after the insert instead.
const exists = () => run(`SELECT 1 AS found FROM users WHERE email = ${q(email)};`).some((r) => (r?.results?.length ?? 0) > 0);

// --reset: change the password of an existing admin (the plain mode never touches an existing user).
if (process.argv.includes('--reset')) {
  if (!exists()) {
    console.error(`No hay ningún usuario con ${email}. Quita --reset para crearlo.`);
    process.exit(1);
  }
  run(`UPDATE users SET password_hash = ${q(passwordHash)}, updated_at = ${q(now)} WHERE email = ${q(email)} AND role = 'admin';`);
  // The hash is salted, so the stored value only equals the new one if the UPDATE really ran.
  const changed = run(`SELECT 1 AS ok FROM users WHERE email = ${q(email)} AND password_hash = ${q(passwordHash)};`).some(
    (r) => (r?.results?.length ?? 0) > 0,
  );
  if (!changed) {
    console.error('No se pudo cambiar la contraseña. ¿El usuario existe y tiene rol admin?');
    process.exit(1);
  }
  console.log(`Contraseña restablecida para ${email}. Las sesiones ya abiertas no se cierran.`);
  process.exit(0);
}

if (exists()) {
  console.log(`Ya existía un usuario con ${email}; no se modificó.`);
  process.exit(0);
}
run(sql);
if (!exists()) {
  // INSERT OR IGNORE drops the row silently when a constraint fails, so say it out loud.
  console.error('No se pudo crear el administrador: la base ignoró la inserción. Revisa las restricciones de la tabla users.');
  process.exit(1);
}
console.log(`Administrador creado: ${email}`);
