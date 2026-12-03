import type { Bindings } from '../src/env';

declare global {
  namespace Cloudflare {
    interface Env extends Bindings {
      TEST_MIGRATIONS: import('cloudflare:test').D1Migration[];
      TEST_SEED_SQL: string;
    }
    // Types `exports.default` from cloudflare:workers (what `wrangler types` would generate).
    interface GlobalProps {
      mainModule: typeof import('../src/index');
    }
  }
}

export {};
