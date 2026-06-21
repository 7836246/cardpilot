import { prisma } from '@cardpilot/db';

export async function getSettings() {
  return prisma.setting.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  });
}

export interface UpdateSettingsInput {
  storeName?: string;
  currency?: string;
  contactEmail?: string | null;
  merchantWebhookUrl?: string | null;
  merchantWebhookSecret?: string | null;
}

function orNull(v: string | null | undefined): string | null | undefined {
  if (v === undefined) return undefined;
  return (v ?? '').trim() || null;
}

export async function updateSettings(input: UpdateSettingsInput) {
  await getSettings(); // ensure row exists
  return prisma.setting.update({
    where: { id: 'default' },
    data: {
      storeName: input.storeName?.trim() || undefined,
      currency: input.currency?.trim() || undefined,
      contactEmail: orNull(input.contactEmail),
      merchantWebhookUrl: orNull(input.merchantWebhookUrl),
      merchantWebhookSecret: orNull(input.merchantWebhookSecret),
    },
  });
}
