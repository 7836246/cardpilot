import { Errors } from '../errors';
import type { PaymentProvider } from './provider';
import { mockProvider } from './mock';

// Register providers here. Add Stripe / 易支付 implementations later.
const PROVIDERS: Record<string, PaymentProvider> = {
  mock: mockProvider,
};

export function getProvider(name: string): PaymentProvider {
  const p = PROVIDERS[name];
  if (!p) throw Errors.validation(`未知支付渠道: ${name}`);
  return p;
}

export function listProviders(): string[] {
  return Object.keys(PROVIDERS);
}
