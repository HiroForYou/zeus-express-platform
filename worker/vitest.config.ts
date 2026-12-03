import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
  const root = import.meta.dirname;
  if (!existsSync(path.join(root, '../front/dist/index.html'))) {
    throw new Error('Falta front/dist. Ejecuta `pnpm build:front` antes de los tests.');
  }
  const migrations = await readD1Migrations(path.join(root, 'migrations'));
  // Same file the deploy uses, so the tests also prove the seed works.
  const seedSql = readFileSync(path.join(root, 'seed/seed.sql'), 'utf8');

  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            TEST_SEED_SQL: seedSql,
            JWT_SECRET: 'test-only-secret-0123456789abcdefghijklmnop',
            APP_ENV: 'production',
          },
        },
      }),
    ],
    test: {
      setupFiles: ['./test/apply-migrations.ts'],
    },
  };
});
