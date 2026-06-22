import { afterAll, beforeEach } from 'vitest';
import { prisma } from '@cardpilot/db';

// Clean slate before every test for isolation.
beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE order_notes, webhook_deliveries, webhook_subscriptions, coupons, categories, notifications, settings, payments, webhook_events, inventory_items, inventory_batches, deliveries, order_items, orders, audit_logs, idempotency_keys, api_keys, products RESTART IDENTITY CASCADE',
  );
});

afterAll(async () => {
  await prisma.$disconnect();
});
