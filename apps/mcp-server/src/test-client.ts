// Minimal MCP client that spawns the server over stdio and exercises the tools.
// Run: pnpm --filter @cardpilot/mcp-server test:client
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const serverPath = fileURLToPath(new URL('./index.ts', import.meta.url));

const transport = new StdioClientTransport({
  command: 'tsx',
  args: [serverPath],
  env: { ...process.env } as Record<string, string>,
});

const client = new Client({ name: 'cardpilot-test-client', version: '0.0.0' });
await client.connect(transport);

function text(r: unknown): string {
  return (r as { content: { text: string }[] }).content[0]?.text ?? '';
}

const { tools } = await client.listTools();
console.log('TOOLS:', tools.map((t) => t.name).join(', '));

const health = await client.callTool({ name: 'cardpilot_system_health', arguments: {} });
console.log('HEALTH:', text(health).replace(/\s+/g, ' ').slice(0, 80));

// --- write tool two-step flow: dry-run (no token) → confirm (with token) ---
const dry = await client.callTool({
  name: 'cardpilot_product_create',
  arguments: { name: 'MCP 写工具商品', priceCents: 2500 },
});
const dryJson = JSON.parse(text(dry));
console.log('STEP1 requires_confirmation:', dryJson.requires_confirmation, '| risk:', dryJson.risk_level);

const confirmed = await client.callTool({
  name: 'cardpilot_product_create',
  arguments: { name: 'MCP 写工具商品', priceCents: 2500, confirmation_token: dryJson.confirmation_token },
});
const confJson = JSON.parse(text(confirmed));
console.log('STEP2 created:', confJson.ok, '| product:', confJson.product?.name);

await client.close();
process.exit(0);
