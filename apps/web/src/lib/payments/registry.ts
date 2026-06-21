import { Errors } from '../errors';
import type { PaymentProvider } from './provider';
import { mockProvider } from './mock';
import { stripeProvider } from './stripe';

function stripeEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getProvider(name: string): PaymentProvider {
  if (name === 'mock') return mockProvider;
  if (name === 'stripe') {
    if (!stripeEnabled()) throw Errors.validation('Stripe 未配置（缺少 STRIPE_SECRET_KEY）');
    return stripeProvider;
  }
  throw Errors.validation(`未知支付渠道: ${name}`);
}

export function listProviders(): string[] {
  return ['mock', ...(stripeEnabled() ? ['stripe'] : [])];
}
