# Changelog

CardPilot 开发记录。版本号对应路线图阶段。

## 0.4 — 商用基础（当前）

营销、运营与渠道扩展，朝可商用方向打磨。

**支付**
- 支付提供商抽象 + 幂等 webhook（唯一约束防重放）
- Mock 渠道（演示自助支付）+ Stripe 渠道（env 网关、Checkout Session、Stripe 签名校验）
- 店面下单 → 支付页 → 支付成功自动发货

**营销 / 运营**
- 优惠码（百分比/定额、用量上限、有效期；下单服务端计价 + 事务内原子用量守卫）
- 订单取消 / 退款（已发货卡密标记 refunded，不回流可售库存）
- 待支付订单超时自动过期清理（服务 + 端点 + CLI + cron 示例）
- 低库存预警（看板组件 + 跨阈值一次性告警）
- 发货通知（Mock 邮件 + 商户出站签名 webhook）
- 看板营收/订单 14 天趋势（内联 SVG）
- 列表分页 / 搜索 / 状态筛选；批量上下架 / 批量作废库存；CSV 导出

**平台 / 运维**
- 店铺设置、API Key 管理（创建只显示一次 + 吊销）
- 公开接口限流（429 + Retry-After）、安全响应头、请求体大小限制
- `/api/system/metrics` 运营指标；`/docs`（Swagger UI）
- DB 备份/恢复 CLI（pg_dump / pg_restore）
- 自定义 404 / 错误边界 / 加载态；可访问性（focus-visible）与响应式布局

**协议**
- MCP 工具扩充到 12（9 读 + 3 写）：新增 metrics / low_stock / coupon_list
- OpenAPI 覆盖支付、导出、指标、低库存、优惠码等路径

**质量**
- Vitest 37 个集成测试（闭环不变量、幂等、并发单次分配、确认令牌、优惠码、退款、过期、限流、CSV…）
- Playwright 浏览器 e2e（购买闭环 + 登录守卫）
- 全工作区 typecheck 通过；GitHub Actions CI

## 0.1–0.3 — MVP 与 AI 可操作版

- 发卡闭环：商品 / 库存（原子占用、AES-256-GCM 加密）/ 订单 / **幂等自动发货**
- OpenAPI（统一响应规范 + Idempotency-Key + API Key 鉴权）
- 只读 MCP Server → 写工具 + 风险分级 + 确认令牌
- 管理后台 + 店面 UI（server actions）+ 审计日志
- CLI、Docker Compose 自托管、Vitest + CI
