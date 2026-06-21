# @cardpilot/cli

CardPilot 命令行工具。**统一调用 CardPilot OpenAPI**，不直接访问数据库——和 MCP、Web 一样走受控接口。

## 用法

开发期直接用 tsx 运行（或 `pnpm --filter @cardpilot/cli build` 后用 `node dist/index.js`）：

```bash
cd apps/cli
pnpm exec tsx src/index.ts <command>
```

配置保存在 `~/.cardpilot/config.json`（`baseUrl` / `apiKey` / 登录后的 `cookie`）。
也可用环境变量 `CARDPILOT_API_BASE_URL`、`CARDPILOT_API_KEY`。

## 命令

```text
config show                      查看配置
config set-url <url>             设置 API 地址
config set-key <apiKey>          设置只读 API Key
login -u <user> -p <pass>        管理员登录（保存会话，用于写操作）
health                           健康检查
metrics                          运营指标（计数 / DB 延迟 / 运行时长）
db backup [-o <file>]            pg_dump 备份（本地，需 DATABASE_URL）
db restore <file>                pg_restore 恢复（会覆盖现有数据）
product list [--status <s>]      商品列表
product create -n <name> -p <yuan> [-d <desc>] [--publish]
product publish <id>             上架
product unpublish <id>           下架
inventory import <productId> -f <file> [--note <n>]   按行导入库存
inventory summary <productId>    库存概况
order list [--status <s>]        订单列表
order get <idOrNo>               订单详情
task expire-orders [-m <min>]    取消超时未支付订单（默认 30 分钟）
```

挂 cron 自动清理超时订单（先 `login` 保存会话）：

```cron
*/15 * * * * cd /path/to/cardpilot && pnpm --filter @cardpilot/cli exec tsx src/index.ts task expire-orders -m 30
```

读操作用 API Key 即可；写操作需要先 `login`（写操作仅限管理员，API Key 为只读）。
