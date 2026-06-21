import { defineConfig } from 'vitest/config';

const TEST_DB = 'postgresql://cardpilot:cardpilot@localhost:5433/cardpilot_test?schema=public';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/global-setup.ts'],
    setupFiles: ['./tests/setup.ts'],
    // tests share a single database; run files serially to keep them isolated.
    fileParallelism: false,
    env: {
      DATABASE_URL: TEST_DB,
      INVENTORY_ENCRYPTION_KEY:
        '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      NODE_ENV: 'test',
    },
  },
});
