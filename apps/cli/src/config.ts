import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DIR = join(homedir(), '.cardpilot');
const FILE = join(DIR, 'config.json');

export interface Config {
  baseUrl: string;
  apiKey?: string;
  cookie?: string;
}

export function loadConfig(): Config {
  const base: Config = {
    baseUrl: process.env.CARDPILOT_API_BASE_URL ?? 'http://localhost:3100',
    apiKey: process.env.CARDPILOT_API_KEY,
  };
  if (existsSync(FILE)) {
    try {
      return { ...base, ...(JSON.parse(readFileSync(FILE, 'utf8')) as Partial<Config>) };
    } catch {
      // ignore malformed config
    }
  }
  return base;
}

export function saveConfig(patch: Partial<Config>): Config {
  const cfg = { ...loadConfig(), ...patch };
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(cfg, null, 2));
  return cfg;
}

export function configPath(): string {
  return FILE;
}
