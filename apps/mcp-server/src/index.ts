import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { apiGet, baseUrl, type ApiResult } from './client.js';

// When launched standalone, load the root .env. A real MCP client normally
// injects CARDPILOT_API_BASE_URL / CARDPILOT_API_KEY via its own config.
const rootEnv = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const ORDER_STATUS = ['pending', 'paid', 'delivering', 'delivered', 'failed', 'cancelled', 'refunded'] as const;
const PRODUCT_STATUS = ['draft', 'published', 'unpublished', 'archived'] as const;

function toToolResult(r: ApiResult) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(r.body, null, 2) }],
    isError: !r.ok,
  };
}

const server = new McpServer({ name: 'cardpilot', version: '0.1.0' });

server.tool(
  'cardpilot_system_health',
  'CardPilot 健康检查：返回服务与数据库状态。',
  {},
  async () => toToolResult(await apiGet('/api/system/health')),
);

server.tool(
  'cardpilot_product_list',
  '列出商品。可选 status 过滤（draft/published/unpublished/archived）。返回包含可用库存数。',
  { status: z.enum(PRODUCT_STATUS).optional().describe('按状态过滤') },
  async ({ status }) => toToolResult(await apiGet('/api/products' + (status ? `?status=${status}` : ''))),
);

server.tool(
  'cardpilot_product_get',
  '获取单个商品详情，可用 id 或 slug。',
  { idOrSlug: z.string().describe('商品 id 或 slug') },
  async ({ idOrSlug }) => toToolResult(await apiGet(`/api/products/${encodeURIComponent(idOrSlug)}`)),
);

server.tool(
  'cardpilot_inventory_summary',
  '查询某商品的库存概况（总量、可用、已占用、已发货等）。',
  { productId: z.string().describe('商品 id') },
  async ({ productId }) =>
    toToolResult(await apiGet(`/api/inventory/summary?productId=${encodeURIComponent(productId)}`)),
);

server.tool(
  'cardpilot_order_list',
  '列出订单。可选 status 过滤。',
  { status: z.enum(ORDER_STATUS).optional().describe('按订单状态过滤') },
  async ({ status }) => toToolResult(await apiGet('/api/orders' + (status ? `?status=${status}` : ''))),
);

server.tool(
  'cardpilot_order_get',
  '获取订单详情，可用 id 或 orderNo。不返回明文卡密（只读边界）。',
  { idOrNo: z.string().describe('订单 id 或 orderNo') },
  async ({ idOrNo }) => toToolResult(await apiGet(`/api/orders/${encodeURIComponent(idOrNo)}`)),
);

const transport = new StdioServerTransport();
await server.connect(transport);
// stdout is reserved for JSON-RPC; log to stderr.
console.error(`[cardpilot-mcp] connected via stdio · API base = ${baseUrl()}`);
