// Hand-authored OpenAPI 3.1 document for the CardPilot Core API.
// Served at /api/openapi.json. Kept deliberately small for the MVP surface.

export function buildOpenApiSpec(baseUrl: string) {
  const envelope = {
    type: 'object',
    properties: { ok: { type: 'boolean' } },
    required: ['ok'],
  };
  return {
    openapi: '3.1.0',
    info: {
      title: 'CardPilot Core API',
      version: '0.1.0',
      description:
        'AI-native virtual-goods delivery system. All responses use an { ok, ... } envelope. ' +
        'Mutations accept an optional Idempotency-Key header.',
    },
    servers: [{ url: baseUrl }],
    components: {
      securitySchemes: {
        apiKey: { type: 'http', scheme: 'bearer', description: 'API key as Bearer token (read scope in MVP)' },
      },
      schemas: {
        Envelope: envelope,
        Error: {
          type: 'object',
          properties: {
            ok: { type: 'boolean', enum: [false] },
            code: { type: 'string' },
            message: { type: 'string' },
            details: {},
          },
          required: ['ok', 'code', 'message'],
        },
      },
    },
    paths: {
      '/api/system/health': {
        get: { summary: '健康检查', responses: { '200': { description: 'healthy' }, '503': { description: 'db down' } } },
      },
      '/api/products': {
        get: {
          summary: '商品列表（匿名仅返回已上架）',
          parameters: [{ name: 'status', in: 'query', schema: { type: 'string' } }],
          responses: { '200': { description: 'ok' } },
        },
        post: {
          summary: '创建商品（管理员）',
          security: [{ apiKey: [] }],
          responses: { '201': { description: 'created' }, '401': { description: 'unauthorized' } },
        },
      },
      '/api/products/{idOrSlug}': {
        get: { summary: '商品详情', parameters: [pathParam('idOrSlug')], responses: { '200': { description: 'ok' }, '404': { description: 'not found' } } },
        patch: { summary: '更新商品（管理员）', parameters: [pathParam('idOrSlug')], responses: { '200': { description: 'ok' } } },
      },
      '/api/products/{idOrSlug}/transition': {
        post: { summary: '商品上下架/归档（管理员）', parameters: [pathParam('idOrSlug')], responses: { '200': { description: 'ok' } } },
      },
      '/api/inventory/import': {
        post: { summary: '导入库存（管理员）', security: [{ apiKey: [] }], responses: { '201': { description: 'imported' } } },
      },
      '/api/inventory/summary': {
        get: { summary: '库存概况（读）', parameters: [{ name: 'productId', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'ok' } } },
      },
      '/api/orders': {
        get: { summary: '订单列表（读）', responses: { '200': { description: 'ok' } } },
        post: { summary: '创建订单（公开）', responses: { '201': { description: 'created' } } },
      },
      '/api/orders/{idOrNo}': {
        get: { summary: '订单详情（读，不含明文卡密）', parameters: [pathParam('idOrNo')], responses: { '200': { description: 'ok' } } },
      },
      '/api/orders/{idOrNo}/pay': {
        post: { summary: '标记已支付并发货（管理员，幂等）', parameters: [pathParam('idOrNo')], responses: { '200': { description: 'ok' } } },
      },
      '/api/orders/query/{token}': {
        get: { summary: '凭查询令牌获取订单与已发货卡密（买家）', parameters: [pathParam('token')], responses: { '200': { description: 'ok' } } },
      },
      '/api/audit-logs': {
        get: { summary: '审计日志（读）', responses: { '200': { description: 'ok' } } },
      },
      '/api/system/metrics': {
        get: { summary: '运营指标（读）', security: [{ apiKey: [] }], responses: { '200': { description: 'ok' } } },
      },
      '/api/products/low-stock': {
        get: { summary: '低库存商品（读）', security: [{ apiKey: [] }], responses: { '200': { description: 'ok' } } },
      },
      '/api/coupons': {
        get: { summary: '优惠码列表（读）', security: [{ apiKey: [] }], responses: { '200': { description: 'ok' } } },
      },
      '/api/payments': {
        post: { summary: '创建支付意图（公开，返回 payUrl）', responses: { '201': { description: 'created' } } },
      },
      '/api/payments/webhook/{provider}': {
        post: { summary: '支付渠道回调（验签、幂等）', parameters: [pathParam('provider')], responses: { '200': { description: 'ok' } } },
      },
      '/api/export/orders': {
        get: { summary: '导出订单 CSV（管理员）', responses: { '200': { description: 'csv' } } },
      },
      '/api/export/inventory': {
        get: { summary: '导出库存 CSV（管理员）', responses: { '200': { description: 'csv' } } },
      },
    },
  };
}

function pathParam(name: string) {
  return { name, in: 'path', required: true, schema: { type: 'string' } };
}
