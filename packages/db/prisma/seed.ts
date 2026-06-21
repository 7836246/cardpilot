import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '../generated/client/index.js';
import { encryptPayload, fingerprint, hashApiKey } from '../src/crypto.js';

// Load the single root .env so DATABASE_URL / keys are available when run via tsx.
const rootEnv = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const prisma = new PrismaClient();

async function main() {
  // 1. Seed API keys for agents: a read-only key and a write key.
  const readKey = process.env.CARDPILOT_READ_API_KEY ?? 'ck_dev_readonly_key';
  await prisma.apiKey.upsert({
    where: { keyHash: hashApiKey(readKey) },
    update: {},
    create: { name: 'dev read-only key', keyHash: hashApiKey(readKey), prefix: readKey.slice(0, 8), scope: 'read' },
  });
  console.log(`✓ API key ready (scope=read):  ${readKey}`);

  const writeKey = process.env.CARDPILOT_WRITE_API_KEY ?? 'ck_dev_write_key';
  await prisma.apiKey.upsert({
    where: { keyHash: hashApiKey(writeKey) },
    update: {},
    create: { name: 'dev write key', keyHash: hashApiKey(writeKey), prefix: writeKey.slice(0, 8), scope: 'write' },
  });
  console.log(`✓ API key ready (scope=write): ${writeKey}`);

  // 2. Seed a sample published product with inventory.
  const slug = 'sample-card';
  const product = await prisma.product.upsert({
    where: { slug },
    update: {},
    create: {
      name: '示例卡密商品',
      slug,
      description: '这是一个用于演示的卡密商品，库存为一次性兑换码。',
      priceCents: 990,
      currency: 'CNY',
      status: 'published',
      deliveryType: 'card_key',
      sortOrder: 0,
    },
  });

  const existing = await prisma.inventoryItem.count({ where: { productId: product.id } });
  if (existing === 0) {
    const batch = await prisma.inventoryBatch.create({
      data: { productId: product.id, note: 'seed batch', total: 10 },
    });
    const codes = Array.from({ length: 10 }, (_, i) => `DEMO-CODE-${String(i + 1).padStart(4, '0')}`);
    await prisma.inventoryItem.createMany({
      data: codes.map((code) => ({
        productId: product.id,
        batchId: batch.id,
        payloadEnc: encryptPayload(code),
        fingerprint: fingerprint(code),
        status: 'available' as const,
      })),
    });
    console.log(`✓ Seeded product "${product.name}" with ${codes.length} inventory items`);
  } else {
    console.log(`• Product "${product.name}" already has ${existing} inventory items, skipping`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
