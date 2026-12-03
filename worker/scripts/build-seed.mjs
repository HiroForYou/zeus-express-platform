// Genera seed/seed.sql a partir de back/data/zeus.sqlite (datos iniciales del MVP).
//   node scripts/build-seed.mjs [ruta/al/archivo.sqlite]
//
// - Importa pricing_rates, shipments y tracking_history con sus ids originales,
//   así las relaciones (tracking_history.shipment_id -> shipments.id) se conservan.
// - INSERT OR IGNORE por clave primaria: ejecutar el seed varias veces no duplica filas
//   ni pisa cambios hechos después en D1.
// - NO importa users ni refresh_tokens: contienen el hash de credenciales de ejemplo
//   (admin123) y sesiones vivas. El administrador se crea con `pnpm admin:sql`.
//
// Usa el sql.js que ya instala back/ (solo en Node, nunca dentro del Worker).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const source = resolve(process.argv[2] ?? resolve(root, '../back/data/zeus.sqlite'));
const target = resolve(root, 'seed/seed.sql');

const require = createRequire(resolve(root, '../back/package.json'));
const initSqlJs = require('sql.js');

const TABLES = ['pricing_rates', 'shipments', 'tracking_history'];

function literal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (v instanceof Uint8Array) return `X'${Buffer.from(v).toString('hex')}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

const SQL = await initSqlJs();
const db = new SQL.Database(readFileSync(source));

const lines = [
  '-- Generado por worker/scripts/build-seed.mjs. No editar a mano.',
  `-- Origen: ${source.split(/[\\/]/).slice(-3).join('/')}`,
  '-- Idempotente: INSERT OR IGNORE por clave primaria.',
  '',
];
const counts = {};
for (const table of TABLES) {
  const res = db.exec(`SELECT * FROM "${table}" ORDER BY rowid`);
  if (!res.length) { counts[table] = 0; continue; }
  const { columns, values } = res[0];
  const cols = columns.map((c) => `"${c}"`).join(', ');
  lines.push(`-- ${table}: ${values.length} filas`);
  for (const row of values) {
    lines.push(`INSERT OR IGNORE INTO "${table}" (${cols}) VALUES (${row.map(literal).join(', ')});`);
  }
  lines.push('');
  counts[table] = values.length;
}

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, lines.join('\n'), 'utf8');
console.log(`seed escrito en ${target}`, counts);
