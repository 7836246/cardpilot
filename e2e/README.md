# @cardpilot/e2e

浏览器端到端测试（Playwright），在真实 Chromium 中驱动店面 UI。

## 运行

```bash
# 1. 确保 Web 已在 http://localhost:3100 运行（pnpm dev），且已 seed 示例商品
# 2. 首次需要安装浏览器
pnpm --filter @cardpilot/e2e exec playwright install chromium chromium-headless-shell
# 3. 运行
pnpm --filter @cardpilot/e2e test:e2e
```

覆盖：
- 买家完整购买链路：商品页 → 创建订单 → 支付页 → 模拟支付成功 → 看到卡密
- 管理后台未登录跳转到登录页

> 不纳入主 CI（需要浏览器二进制与运行中的服务）；本地或带浏览器的流水线中运行。
