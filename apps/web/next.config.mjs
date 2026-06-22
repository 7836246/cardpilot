import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Load the single root .env so server code (route handlers, server components)
// sees DATABASE_URL and friends regardless of cwd.
const rootEnv = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), camera=()' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@cardpilot/db'],
  serverExternalPackages: ['@prisma/client', '.prisma/client', 'nodemailer'],
  eslint: { ignoreDuringBuilds: true },
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
