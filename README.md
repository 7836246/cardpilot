# CardPilot

CardPilot 是一个 AI-native 的开源虚拟商品交付系统（俗称发卡系统）。

它的核心是把“数字商品的售卖、库存、订单、支付与自动交付”做成一套稳定的业务能力，并从第一天就为 AI Agent 设计开放协议，让 Codex、Claude Code、Cursor、第三方 Agent 或自研助手都可以通过受控接口安全地管理和运营业务。

> 命名说明：CardPilot 面向的是“卡密、账号、兑换码、链接、数字内容”等虚拟商品的自动化交付，不针对任何擦边或违规业务。

一句话：

```text
CardPilot = 开源发卡系统 + AI 可操作协议 + 受控自动化工具层
```

## 快速开始

### 方式一：Docker（一条命令自托管）

```bash
cd docker
docker compose up --build
```

启动后访问 <http://localhost:3100>，管理后台默认账号 `admin / admin123`。
首次启动会自动建表、灌入一个示例商品与 10 条库存。

### 方式二：本地开发

需要 Node ≥ 20、pnpm、一个 PostgreSQL（可用 Docker 起一个）。

```bash
# 1. 安装依赖
pnpm install

# 2. 准备环境变量
cp .env.example .env        # 按需修改；默认连本机 5433 端口的 Postgres

# 3. 起一个 Postgres（如果还没有）
docker run -d --name cardpilot-pg \
  -e POSTGRES_USER=cardpilot -e POSTGRES_PASSWORD=cardpilot -e POSTGRES_DB=cardpilot \
  -p 5433:5432 postgres:17-alpine

# 4. 建表 + 灌示例数据
pnpm db:migrate
pnpm db:seed

# 5. 启动 Web（管理后台 + 店面 + OpenAPI）
pnpm dev                    # http://localhost:3100
```

MCP Server（给 Claude Code / Codex / Cursor 等 Agent 用）：

```bash
pnpm --filter @cardpilot/mcp-server start          # 启动只读 MCP（需 Web 已运行）
pnpm --filter @cardpilot/mcp-server test:client    # 自测：列出工具并调用
```

接入方式见 [apps/mcp-server/README.md](apps/mcp-server/README.md) 与根目录 [.mcp.json](.mcp.json)。

### 试一下完整闭环

后台「商品 → 导入库存 → 上架」，店面下单，回到后台订单详情点「标记已支付并发货」，
店面订单页即可看到卡密。OpenAPI 文档见 <http://localhost:3100/api/openapi.json>。

## 项目结构

```text
apps/
  web/          Next.js：管理后台 + 店面 + OpenAPI（route handlers）
  mcp-server/   独立 stdio MCP Server（经 OpenAPI 调用，不碰数据库）
  cli/          命令行工具（统一走 OpenAPI；含运维任务/备份）
packages/
  db/           Prisma schema + 客户端 + AES-256-GCM 库存加密 + seed
adapters/       各 AI 平台接入说明（Skills Adapter）
e2e/            Playwright 浏览器端到端测试
docker/         Dockerfile + docker-compose.yml
docs/           technical-plan.md 等
```

## 已实现功能

经端到端验证、并有自动化测试覆盖的能力：

**发卡核心**
- ✅ 完整闭环：建商品 → 导入库存 → 下单 → 支付 → **自动发货** → 凭令牌取卡密
- ✅ 库存**原子占用**（`FOR UPDATE SKIP LOCKED`）+ 发货**幂等**（重复/并发支付不重复发货）
- ✅ 库存 AES-256-GCM 加密落库；明文永不进审计/导出/MCP
- ✅ 订单取消、退款（已发货卡密标记 refunded，不回流可售）、超时自动过期清理

**支付**
- ✅ 支付提供商抽象 + 幂等 webhook（唯一约束防重放）
- ✅ Mock 渠道（演示自助支付）+ **Stripe 渠道**（env 网关、Checkout + 签名校验）

**营销 / 运营**
- ✅ 优惠码（百分比/定额、用量上限、有效期，下单服务端计价 + 原子用量守卫）
- ✅ 低库存预警（看板组件 + 跨阈值告警）
- ✅ 发货通知（Mock 邮件 + 商户出站签名 webhook）
- ✅ 看板营收/订单 14 天趋势（内联 SVG）
- ✅ 列表分页/搜索/筛选、批量上下架、批量作废库存、CSV 导出

**协议层（三协议，统一受控核心）**
- ✅ OpenAPI（统一响应规范 + Idempotency-Key + API Key 鉴权）+ `/docs`（Swagger UI）
- ✅ **MCP Server**（9 读 + 3 写工具；写操作走 dry-run 预览 → 确认令牌；Claude Code / Codex / Cursor 可接入）
- ✅ **CLI**（商品/库存/订单/指标/运维任务/数据库备份恢复）

**平台 / 运维**
- ✅ 店铺设置、API Key 管理（创建只显示一次 + 吊销）
- ✅ 公开接口限流（429）、安全响应头、请求体大小限制
- ✅ 审计日志（脱敏）、`/api/system/metrics` 指标、健康检查
- ✅ Docker Compose 一键自托管；Vitest 测试套件 + Playwright e2e + GitHub Actions CI

**当前阶段约定**
- 写操作仅限管理员或写权限 API Key；危险操作默认禁止
- 确认令牌为无状态 HMAC（5 分钟、绑定参数）；后续可加单次使用语义

## 项目定位

CardPilot 不是“给传统发卡后台加一个聊天框”，也不是“让 AI 拿着 root 权限随便执行命令”。

CardPilot 的核心目标是做一个真正适合 AI 接管的发卡系统：

- 发卡系统本体由 CardPilot 提供
- 商品、库存、订单、支付、发货、任务都走统一核心 API
- AI 不能直接操作数据库
- AI 不能绕过权限系统
- AI 不能自由执行未知命令
- AI 只能通过 OpenAPI、MCP、CLI、Skills Adapter 等开放协议调用受控能力
- 所有关键操作都有计划、确认、执行、审计和结果验证

## 为什么要做 CardPilot

传统发卡系统的问题不只是后台不好用，而是它们大多不是为 AI Agent 设计的。

当 AI 想帮用户完成这些事情时：

```text
上架一个商品
导入一批库存
下架某个商品但保留库存
查询今天订单
检查支付回调
备份数据库
创建定时库存提醒
升级系统
```

传统系统通常只能让 AI 模拟人去点后台，或者直接改数据库、改配置、跑命令。这些方式都不稳定，也不安全。

CardPilot 要解决的是：**让 AI 有一套正式、稳定、受控、可审计的发卡系统操作协议。**

## 核心理念

### CardPilot Core 是唯一事实源

商品、库存、订单、支付、发货、任务、日志和权限都由 CardPilot Core 管理。

AI Agent 不能直接绕过 Core 操作数据库或服务器。所有外部系统都必须通过 CardPilot 暴露的标准接口完成操作。

### AI 负责理解和规划，系统负责执行

AI 的职责：

- 理解用户自然语言
- 生成结构化意图
- 拆解任务计划
- 解释风险
- 请求用户确认
- 调用受控工具
- 总结执行结果

CardPilot 的职责：

- 校验权限
- 执行动作
- 写入审计日志
- 维护真实状态
- 返回结构化结果
- 提供回滚和恢复能力

### 协议优先

CardPilot 会优先开放协议，而不是只做一个封闭后台。

但协议不是一次全上。早期只做两个，把故事讲通；其余按需要再加：

**第一阶段（地基 + 差异化）**

- OpenAPI：通用 HTTP API，所有客户端和工具的唯一入口
- MCP Server：给 Codex、Claude Code、Cursor 等 Agent 使用的工具协议（差异化所在）

**后续阶段**

- CLI：给开发者、服务器脚本和自动化流水线使用（0.2 引入）
- Skills Adapter：给不同 AI 平台提供上下文、规则和最佳实践（本质是文档，MCP 跑通后自然产出）
- Webhook：对接支付、通知、监控和第三方系统

说明：MCP Server 从第一天就作为独立进程/独立包存在，不塞进 Web 的 HTTP 路由。MCP 是长连接模型，和 HTTP 请求生命周期不同，提前隔离能避免后期拆分成本。

## 产品架构

```text
AI Agent / 开发者 / 控制台
  |
  |-- Web 控制台
  |-- CLI
  |-- MCP Client
  |-- Codex Skill
  |-- Claude Skill
  |-- 第三方自动化系统
  |
开放协议层
  |
  |-- OpenAPI
  |-- MCP Server
  |-- CLI Adapter
  |-- Skills Adapter
  |-- Webhook
  |
CardPilot Core
  |
  |-- 商品系统
  |-- 库存系统
  |-- 订单系统
  |-- 支付系统
  |-- 自动发货系统
  |-- 定时任务系统
  |-- 权限系统
  |-- 审计系统
  |
基础设施
  |
  |-- PostgreSQL
  |-- Redis
  |-- 对象存储
  |-- 队列
  |-- 通知渠道
```

## 核心能力

### 发卡系统能力

- 商品创建、编辑、上架、下架
- 商品分组和排序
- 卡密、账号、链接、文本等库存类型
- 批量导入库存
- 库存占用、发货、回滚和异常标记
- 订单创建、支付、查询和发货
- 自动发货
- 订单查询页
- 支付回调处理
- 基础运营统计

### AI 可操作能力

CardPilot 会把常见运营动作封装成工具。

示例：

```text
cardpilot.product.create
cardpilot.product.publish
cardpilot.product.unpublish
cardpilot.product.update_price
cardpilot.inventory.import
cardpilot.inventory.check
cardpilot.order.query
cardpilot.order.resend_delivery
cardpilot.task.schedule
cardpilot.system.health
cardpilot.backup.create
```

AI Agent 调用工具时必须得到结构化结果：

```json
{
  "ok": true,
  "action": "product.publish",
  "resource_type": "product",
  "resource_id": "prod_123",
  "risk_level": "medium",
  "requires_confirmation": true,
  "audit_id": "audit_456",
  "message": "商品已上架"
}
```

### 部署与运维能力

CardPilot 也会为部署和运维提供受控能力：

- 环境检测
- Docker Compose 部署
- 配置生成
- 健康检查
- 服务重启
- 数据库备份
- 系统升级
- 证书检查
- 定时巡检
- 异常提醒

这些动作同样必须走计划、确认、执行、审计流程。

## 开放协议

### OpenAPI

OpenAPI 是 CardPilot 的基础协议。

它适合：

- Web 控制台
- 移动端
- 第三方系统
- 自研 Agent
- 自动化脚本

### MCP Server

MCP Server 是 CardPilot 面向 AI Agent 的重点协议。

它适合：

- Codex
- Claude Code
- Cursor
- Continue
- 其他支持 MCP 的 Agent

MCP 工具不会直接执行任意命令，而是映射到 CardPilot Core 的受控操作。

### CLI

CLI 面向开发者和运维场景。

示例：

```bash
cardpilot product create
cardpilot inventory import
cardpilot order list
cardpilot system health
cardpilot backup create
```

CLI 本质上也是调用 CardPilot API，不绕过 Core。

### Skills Adapter

Skills Adapter 用来告诉不同 AI 平台如何理解和操作 CardPilot。

它包括：

- 项目上下文
- 可用工具说明
- 高风险操作规则
- 常见任务流程
- 错误处理策略
- 不允许的行为边界

Skills 不是 CardPilot 的核心执行协议。真正执行仍然走 OpenAPI 或 MCP。

## 操作安全

CardPilot 把操作分成不同风险等级：

| 风险等级 | 示例操作 | 策略 |
| --- | --- | --- |
| 低风险 | 查询商品、查看库存、查询订单、健康检查 | 可直接执行 |
| 中风险 | 上架商品、下架商品、修改价格、导入库存 | 需要确认 |
| 高风险 | 删除库存、重新发货、重启服务、升级系统 | 必须确认 |
| 危险操作 | 清空数据、删除数据库、重置系统 | 二次确认或默认禁止 |

每个关键动作都应该有：

- 操作计划
- 用户确认
- 权限校验
- 审计日志
- 执行结果
- 失败原因
- 可恢复方案

## MVP 范围

MVP 的目标只有一个：**用最小的代价证明“protocol-first 的发卡系统”这条路是通的**，而不是做一个功能完整的系统。

所以第一刀只砍三样：

```text
1. 发卡闭环（手动支付，先不接真实支付渠道）
   创建商品 -> 导入库存 -> 创建订单 -> 标记已支付 -> 自动发货 -> 订单查询
2. 一个能跑的 OpenAPI（上面闭环的 HTTP 入口）
3. 一个只读的 MCP Server（仅 list / get / health 三类工具）
```

为什么 MCP 先做只读：让 Claude Code 能通过 MCP “看到”你的发卡系统，这一刻就足以证明整个理念成立。写操作、确认流、CLI、控制台美化全部往后放。

MVP 必须包含：

- CardPilot Core（商品 / 库存 / 订单 / 发货 四个模块）
- 库存原子占用 + 发货幂等（这是发卡系统真正的核心，不能省）
- 手动支付确认（不接真实支付渠道）
- 一个能跑通闭环的 OpenAPI
- 只读 MCP Server（独立进程）
- 基础审计日志
- 一个够用就行的最简管理页（能创建商品、导入库存、看订单即可，不追求美观）

**MVP 明确不做**：真实支付渠道、CLI、Skills Adapter、Webhook、权限系统、多商品类型、定时任务、漂亮的控制台。

验收标准（能演示即算成功）：

```text
能创建一个商品
能导入 10 条库存
能创建订单并标记已支付
支付后能自动发出 1 条库存
重复标记支付不会重复发货
Claude Code / Codex 能通过 MCP 查询到这个商品和库存概况
```

## 技术方案

完整方案见：

[docs/technical-plan.md](docs/technical-plan.md)

## 适合谁

- 想搭建开源发卡系统的个人或团队
- 销售虚拟商品、卡密、账号、兑换码、数字内容的商家
- 希望用 AI Agent 管理业务系统的开发者
- 想研究 MCP、Agent 工具调用和业务系统结合的技术团队
- 想构建可被 Codex、Claude Code、Cursor 等工具接管的开源系统的贡献者

## 不适合什么场景

- 不适合违法违规业务
- 不适合绕过平台规则或支付规则的业务
- 不适合让 AI 直接接管 root 权限自由执行命令
- 不适合跳过确认机制执行高风险操作
- 不适合直接把敏感密钥暴露给模型

## 开发状态

发卡核心闭环、三协议（OpenAPI / MCP / CLI）、支付与运营功能均已实现并有测试覆盖（见上方「已实现功能」）。

后续方向：

1. 真实支付渠道扩展（易支付等）与对账
2. 多商品类型 / 规格、库存批次管理增强
3. 团队 / 多租户与细粒度权限
4. 单次使用确认令牌、更完善的风控
5. 插件机制与更多通知渠道（真实 SMTP / IM）

## 贡献方向

欢迎参与以下方向：

- 发卡系统核心设计
- 商品和库存模型
- 订单和发货流程
- OpenAPI 设计
- MCP Server 设计
- CLI 设计
- Web 控制台
- 安全审计
- 部署方案
- 文档和示例

贡献时请遵守：

- 不提交真实密钥、密码或 Token
- 不绕过 CardPilot Core 直接改数据库
- 不让 AI 工具执行无限制命令
- 不把危险操作做成默认自动执行
- 高风险能力必须有确认和审计

## 开源协议

开源协议暂未最终确定。

如果项目希望防止被闭源 SaaS 直接套壳，建议使用 AGPL-3.0。

如果项目更重视传播和二次开发自由度，可以使用 MIT。

## 愿景

CardPilot 希望成为 AI 时代的开源发卡系统标准底座。

它不是让 AI 去模拟人类点击后台，而是为 AI 提供一套正式、稳定、安全、可审计的业务操作协议。

最终，任何支持 MCP、OpenAPI 或 CLI 的 AI Agent，都应该可以在用户授权下安全地管理 CardPilot。
