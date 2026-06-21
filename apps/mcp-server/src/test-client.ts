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

const { tools } = await client.listTools();
console.log('TOOLS:', tools.map((t) => t.name).join(', '));

const health = await client.callTool({ name: 'cardpilot_system_health', arguments: {} });
console.log('HEALTH:', JSON.stringify((health as { content: { text: string }[] }).content[0]?.text));

const list = await client.callTool({ name: 'cardpilot_product_list', arguments: { status: 'published' } });
const listText = (list as { content: { text: string }[] }).content[0]?.text ?? '';
console.log('PRODUCTS:', listText.slice(0, 300));

await client.close();
process.exit(0);
