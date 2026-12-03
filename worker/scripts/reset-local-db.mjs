// Borra la base D1 local de wrangler (.wrangler/state/v3/d1). Solo afecta a tu máquina.
// Después, `pnpm db:setup:local` vuelve a aplicar migraciones y seed.
import { rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../.wrangler/state/v3/d1');
if (existsSync(dir)) {
  rmSync(dir, { recursive: true, force: true });
  console.log(`Base local eliminada: ${dir}`);
} else {
  console.log('No había base local.');
}
