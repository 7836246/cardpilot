# CardPilot Agent 接入说明（Skills Adapter）

本文件告诉接入的 AI Agent（Claude Code / Codex / Cursor / 自研 Agent）如何理解并安全操作 CardPilot。

## CardPilot 是什么

CardPilot 是一个 AI-native 的开源虚拟商品交付系统（发卡系统）。它把商品、库存、订单、支付、
发货统一收敛到 CardPilot Core，并通过 OpenAPI 与 MCP 对外暴露**受控**能力。

## 你可以做什么

**读取（任意有效 API Key）：**

- `cardpilot_system_health` — 健康检查
- `cardpilot_product_list` / `cardpilot_product_get` — 查看商品与库存数
- `cardpilot_inventory_summary` — 查看库存概况
- `cardpilot_order_list` / `cardpilot_order_get` — 查看订单（不含明文卡密）

**写入（需要写权限 API Key，且中/高风险需确认）：**

- `cardpilot_product_create` — 创建商品（中风险）
- `cardpilot_product_publish` — 上架 / 下架（中风险）
- `cardpilot_inventory_import` — 导入库存（中风险）

### 写操作的确认流程（必须遵守）

1. 先**不带** `confirmation_token` 调用写工具 → 返回 `requires_confirmation: true`、`risk_level`、`preview` 和一个 `confirmation_token`（此时**未执行**）。
2. 把 `preview` 清楚地展示给用户，说明将发生什么。
3. **得到用户明确同意后**，用**完全相同的参数** + `confirmation_token` 再次调用 → 才会真正执行。
4. 令牌 5 分钟有效、与参数绑定：改了参数或超时都会失效，需要重新走一遍。

## 你不可以做什么（硬边界）

- ❌ 不能直接访问数据库或执行 SQL / Shell
- ❌ 不能读取库存或订单中的**明文卡密**（仅买家凭查询令牌可见）
- ❌ 不能跳过确认令牌直接执行中/高风险写操作
- ❌ 不能执行“危险”级操作（清库/删库等，默认禁止）
- ❌ 不能标记订单支付 / 发货（属于管理员或支付回调职责）
- ❌ 不能绕过权限或确认机制

## 工作方式建议

1. 先用 `cardpilot_system_health` 确认系统可用。
2. 读取数据时优先用 list 工具定位资源，再用 get 工具取详情。
3. 把结果如实汇报给用户；遇到 `ok: false` 的结构化错误，按 `code` 解释原因，不要臆测。
4. 涉及"修改/上架/发货"等操作时，明确告诉用户当前 MCP 为只读，需走管理控制台或后续写工具（带确认）。

## 风险分级（写操作开放后适用）

| 等级 | 示例 | 策略 |
| --- | --- | --- |
| 低 | 查询、健康检查 | 直接执行 |
| 中 | 上架、改价、导入库存 | 需要确认 |
| 高 | 删除库存、重新发货、重启服务 | 必须确认 |
| 危险 | 清空数据、删库 | 默认禁止 / 二次确认 |
