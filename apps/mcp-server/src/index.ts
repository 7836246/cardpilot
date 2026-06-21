import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { apiGet, apiPost, baseUrl, type ApiResult } from './client.js';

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

server.tool(
  'cardpilot_metrics',
  '运营指标：商品/订单/库存计数、数据库延迟、运行时长。',
  {},
  async () => toToolResult(await apiGet('/api/system/metrics')),
);

server.tool(
  'cardpilot_low_stock',
  '列出可用库存已达预警阈值的商品（需补货）。',
  {},
  async () => toToolResult(await apiGet('/api/products/low-stock')),
);

server.tool(
  'cardpilot_coupon_list',
  '列出优惠码及其用量/有效期/状态。',
  {},
  async () => toToolResult(await apiGet('/api/coupons')),
);

// ---- write tools (require a write-scoped API key; medium/high risk needs confirmation) ----
// Two-step flow: call without confirmation_token → returns a preview +
// confirmation_token; after the USER approves, call again with the token to execute.

const CONFIRM_NOTE =
  '中/高风险写操作。首次不带 confirmation_token 调用会返回预览与 confirmation_token（不执行）；' +
  '请把预览展示给用户，得到明确同意后，再带上同样的参数 + confirmation_token 调用以执行。';

server.tool(
  'cardpilot_product_create',
  `创建商品。${CONFIRM_NOTE}`,
  {
    name: z.string().describe('商品名称'),
    priceCents: z.number().int().nonnegative().describe('价格（单位：分）'),
    description: z.string().optional(),
    confirmation_token: z.string().optional().describe('用户同意后回传的确认令牌'),
  },
  async ({ name, priceCents, description, confirmation_token }) =>
    toToolResult(await apiPost('/api/products', { name, priceCents, description, confirmation_token })),
);

server.tool(
  'cardpilot_product_publish',
  `上架或下架商品。${CONFIRM_NOTE}`,
  {
    idOrSlug: z.string().describe('商品 id 或 slug'),
    action: z.enum(['publish', 'unpublish']).describe('publish=上架, unpublish=下架'),
    confirmation_token: z.string().optional(),
  },
  async ({ idOrSlug, action, confirmation_token }) =>
    toToolResult(
      await apiPost(`/api/products/${encodeURIComponent(idOrSlug)}/transition`, { action, confirmation_token }),
    ),
);

server.tool(
  'cardpilot_inventory_import',
  `导入库存（每条一个卡密/账号/链接）。${CONFIRM_NOTE}`,
  {
    productId: z.string(),
    items: z.array(z.string()).describe('库存内容数组，每项一条'),
    note: z.string().optional(),
    confirmation_token: z.string().optional(),
  },
  async ({ productId, items, note, confirmation_token }) =>
    toToolResult(await apiPost('/api/inventory/import', { productId, items, note, confirmation_token })),
);

const transport = new StdioServerTransport();
await server.connect(transport);
// stdout is reserved for JSON-RPC; log to stderr.
console.error(`[cardpilot-mcp] connected via stdio · API base = ${baseUrl()}`);
