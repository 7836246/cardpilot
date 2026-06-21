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
}

export async function updateSettings(input: UpdateSettingsInput) {
  await getSettings(); // ensure row exists
  return prisma.setting.update({
    where: { id: 'default' },
    data: {
      storeName: input.storeName?.trim() || undefined,
      currency: input.currency?.trim() || undefined,
      contactEmail: input.contactEmail === undefined ? undefined : input.contactEmail?.trim() || null,
    },
  });
}
