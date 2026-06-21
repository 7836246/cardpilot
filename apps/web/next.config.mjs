import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Load the single root .env so server code (route handlers, server components)
// sees DATABASE_URL and friends regardless of cwd.
const rootEnv = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@cardpilot/db'],
  serverExternalPackages: ['@prisma/client', '.prisma/client'],
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
