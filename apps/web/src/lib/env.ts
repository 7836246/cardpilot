function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const env = {
  databaseUrl: required('DATABASE_URL', ''),
  adminUsername: required('ADMIN_USERNAME', 'admin'),
  adminPassword: required('ADMIN_PASSWORD', 'admin123'),
  sessionSecret: required('SESSION_SECRET', 'dev-only-secret-change-me-please-32chars'),
  appBaseUrl: required('APP_BASE_URL', 'http://localhost:3000'),
};
