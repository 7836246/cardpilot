# @cardpilot/mcp-server

CardPilot 面向 AI Agent 的 **MCP Server**。

它是一个独立进程，通过 **stdio** 暴露工具，内部统一调用 CardPilot 的 OpenAPI（携带 API Key），
**不直接访问数据库、不执行任意命令、不返回明文卡密**。写操作需要写权限 API Key，且中/高风险走确认流程。

## 读工具（任意有效 Key）

| 工具 | 说明 |
| --- | --- |
| `cardpilot_system_health` | 服务与数据库健康检查 |
| `cardpilot_product_list` | 商品列表（可按 status 过滤），含可用库存数 |
| `cardpilot_product_get` | 商品详情（id 或 slug） |
| `cardpilot_inventory_summary` | 某商品库存概况 |
| `cardpilot_order_list` | 订单列表（可按 status 过滤） |
| `cardpilot_order_get` | 订单详情（不含明文卡密） |

## 写工具（需写权限 Key + 确认）

| 工具 | 风险 | 说明 |
| --- | --- | --- |
| `cardpilot_product_create` | 中 | 创建商品 |
| `cardpilot_product_publish` | 中 | 上架 / 下架 |
| `cardpilot_inventory_import` | 中 | 导入库存 |

**确认流程**：先不带 `confirmation_token` 调用 → 返回 `requires_confirmation` + `preview` + `confirmation_token`（未执行）；
用户同意后，用相同参数 + `confirmation_token` 再次调用才执行。令牌 5 分钟有效、与参数绑定。
危险级操作默认禁止；标记支付/发货不在 MCP 范围内。

## 环境变量

```bash
CARDPILOT_API_BASE_URL="http://localhost:3100"   # CardPilot Web/OpenAPI 地址
CARDPILOT_API_KEY="ck_dev_readonly_key"           # 只读 API Key（见 seed）
```

## 本地运行 / 自测

```bash
# 启动（需要 CardPilot Web 已在运行）
pnpm --filter @cardpilot/mcp-server start

# 自带测试客户端：拉起 server 并调用工具
pnpm --filter @cardpilot/mcp-server test:client
```

## 接入 Claude Code

在项目根目录的 `.mcp.json`（或全局 MCP 配置）中加入：

```json
{
  "mcpServers": {
    "cardpilot": {
      "command": "pnpm",
      "args": ["--filter", "@cardpilot/mcp-server", "start"],
      "env": {
        "CARDPILOT_API_BASE_URL": "http://localhost:3100",
        "CARDPILOT_API_KEY": "ck_dev_readonly_key"
      }
    }
  }
}
```

构建后也可用编译产物启动：

```json
{
  "mcpServers": {
    "cardpilot": {
      "command": "node",
      "args": ["/absolute/path/to/apps/mcp-server/dist/index.js"],
      "env": {
        "CARDPILOT_API_BASE_URL": "https://your-cardpilot.example.com",
        "CARDPILOT_API_KEY": "ck_xxx"
      }
    }
  }
}
```

Cursor、Codex 等支持 MCP 的客户端配置方式类似（命令 + 环境变量）。
