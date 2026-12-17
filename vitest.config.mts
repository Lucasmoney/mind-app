import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./apps/mobile/src', import.meta.url)),
    },
  },
  test: {
    include: [
      'packages/**/tests/**/*.test.ts',
      'services/**/test/**/*.test.ts',
      'apps/mobile/tests/**/*.test.ts',
    ],
    environment: 'node',
    globals: true,
    // Integration tests share one Postgres test database, so files must run
    // one at a time. The same setting lives in services/api/vitest.config.mts.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
