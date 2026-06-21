import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const ADMIN_URL = 'postgresql://cardpilot:cardpilot@localhost:5433/cardpilot';
const TEST_DB_URL = 'postgresql://cardpilot:cardpilot@localhost:5433/cardpilot_test?schema=public';

export default async function setup() {
  // 1. Ensure the test database exists (idempotent; works in CI too).
  const client = new pg.Client({ connectionString: ADMIN_URL });
  await client.connect();
  const r = await client.query("SELECT 1 FROM pg_database WHERE datname = 'cardpilot_test'");
  if (r.rowCount === 0) await client.query('CREATE DATABASE cardpilot_test');
  await client.end();

  // 2. Apply migrations to the test database.
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
  execSync('pnpm exec prisma migrate deploy --schema=packages/db/prisma/schema.prisma', {
    cwd: repoRoot,
    env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    stdio: 'ignore',
  });
}
