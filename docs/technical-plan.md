# CardPilot 技术方案计划书

## 1. 项目摘要

CardPilot 是一个 AI-native 的开源发卡系统，核心目标是提供完整的虚拟商品售卖能力，并通过开放协议让 AI Agent 可以安全、稳定、可审计地操作系统。

它不是传统发卡后台的 AI 外壳，而是从底层架构开始为 AI 操作设计：

- 发卡系统能力由 CardPilot Core 提供
- 所有业务操作统一走 Core API
- AI Agent 只能通过受控协议调用能力
- 高风险操作必须确认
- 所有关键动作必须审计
- 每个工具返回结构化、可验证的结果

## 2. 产品目标

### 2.1 一句话目标

让用户可以通过 AI Agent 安全地部署、管理和运营自己的发卡系统。

### 2.2 核心用户

- 想自建发卡系统的个人站长
- 销售虚拟商品的小团队
- 想用 AI 管理业务系统的开发者
- 想研究 MCP 和业务系统结合的技术团队
- 需要私有化虚拟商品售卖系统的组织

### 2.3 核心价值

CardPilot 的价值不只在于卖卡密，而在于定义一套“AI 如何操作发卡系统”的标准能力层。

这套能力层可以被以下系统接入：

- Codex
- Claude Code
- Cursor
- Continue
- 自研 Agent
- 自动化脚本
- Web 控制台
- 桌面端或移动端

## 3. 边界定义

### 3.1 CardPilot 要做什么

- 提供完整发卡系统 Core
- 提供商品、库存、订单、支付、发货能力
- 提供 OpenAPI
- 提供 MCP Server
- 提供 CLI
- 提供基础 Web 控制台
- 提供审计、权限、确认和任务日志
- 提供部署和运维的受控工具

### 3.2 CardPilot 不做什么

- 不让 AI 直接改数据库
- 不让 AI 自由执行任意 Shell 命令
- 不把 Skills 当作核心执行协议
- 不优先做复杂营销功能
- 不在第一阶段做完整三端
- 不绕过支付、平台或法律合规要求

## 4. 总体架构

```text
客户端与 Agent
  |
  |-- Web Admin
  |-- Storefront
  |-- CLI
  |-- MCP Client
  |-- Codex Skill
  |-- Claude Skill
  |-- Third-party Agent
  |
协议层
  |
  |-- OpenAPI
  |-- MCP Server
  |-- CLI Adapter
  |-- Webhook
  |-- Skills Adapter
  |
应用层
  |
  |-- Product Service
  |-- Inventory Service
  |-- Order Service
  |-- Payment Service
  |-- Delivery Service
  |-- Task Service
  |-- Audit Service
  |-- Auth Service
  |
基础设施层
  |
  |-- PostgreSQL
  |-- Redis
  |-- Queue
  |-- Object Storage
  |-- Notification Provider
```

## 5. 推荐技术栈

### 5.1 MVP 技术栈

建议第一版使用 TypeScript 全栈，减少跨语言成本。

```text
前端：Next.js + React
后端：Next.js Route Handlers 或 NestJS
数据库：PostgreSQL
ORM：Prisma
缓存：Redis
队列：BullMQ
MCP：TypeScript MCP SDK
CLI：Node.js + Commander
鉴权：Session / JWT
部署：Docker Compose
```

如果追求更清晰的后端边界，可以选择：

```text
前端：Next.js
后端：NestJS
数据库：PostgreSQL
ORM：Prisma
队列：BullMQ
```

### 5.2 推荐选择

第一阶段推荐：

```text
Next.js + Prisma + PostgreSQL + Redis + BullMQ
```

原因：

- MVP 开发速度快
- 前后端统一 TypeScript
- 方便后续拆服务
- 容易同时提供 Web、API、MCP 和 CLI

## 6. 核心模块设计

### 6.1 商品模块

商品是发卡系统的售卖单元。

核心字段：

```text
id
name
slug
description
price
currency
status
delivery_type
stock_strategy
sort_order
created_at
updated_at
```

商品状态：

```text
draft
published
unpublished
archived
```

第一阶段能力：

- 创建商品
- 编辑商品
- 上架商品
- 下架商品
- 查询商品
- 删除或归档商品

### 6.2 库存模块

库存是自动发货的核心。

支持类型：

```text
card_key
account
link
text
file
custom_payload
```

库存状态：

```text
available
reserved
delivered
invalid
refunded
```

关键要求：

- 库存必须支持原子占用
- 支付成功后才能正式发货
- 发货失败要能释放或标记库存
- 库存内容需要加密存储
- 库存导入必须有批次记录

### 6.3 订单模块

订单连接用户、商品、支付和发货。

订单状态：

```text
pending
paid
delivering
delivered
failed
cancelled
refunded
```

第一阶段能力：

- 创建订单
- 查询订单
- 标记支付成功
- 触发自动发货
- 查询发货内容
- 重新发货
- 标记异常订单

### 6.4 支付模块

支付模块第一阶段只做抽象和最小接入，不追求渠道丰富。

建议接口：

```text
create_payment
verify_callback
mark_order_paid
refund_order
```

支付渠道可以先支持：

- 手动支付确认
- 易支付类回调
- Stripe 或其他标准渠道作为后续扩展

支付回调要求：

- 验签
- 幂等
- 记录原始回调
- 不能重复发货
- 异常回调必须可追踪

### 6.5 自动发货模块

发货模块负责把库存交付给用户。

关键流程：

```text
订单支付成功
-> 锁定订单
-> 查询商品发货策略
-> 原子占用库存
-> 写入发货记录
-> 标记库存为已发货
-> 标记订单为已发货
-> 返回查询凭据
```

发货必须幂等。重复回调不能重复扣库存。

### 6.6 审计模块

所有 AI 和管理操作必须进入审计日志。

审计内容：

```text
actor_type
actor_id
action
resource_type
resource_id
risk_level
input_snapshot
result_snapshot
ip
user_agent
created_at
```

AI 工具调用也必须有审计记录。

### 6.7 任务模块

任务模块用于执行长任务和自动化操作。

任务类型：

```text
inventory_import
deployment
backup
system_upgrade
health_check
scheduled_operation
```

任务状态：

```text
pending
waiting_confirmation
running
success
failed
cancelled
rolled_back
```

每个任务由多个步骤组成，每个步骤必须有日志。

## 7. 协议设计

### 7.1 OpenAPI

OpenAPI 是所有客户端和工具的基础。

建议路径：

```text
/api/products
/api/inventory
/api/orders
/api/payments
/api/deliveries
/api/tasks
/api/audit-logs
/api/system
```

每个会改变状态的接口都应该支持：

```text
dry_run
idempotency_key
confirmation_token
```

### 7.2 MCP Server

MCP 工具必须映射到业务动作，而不是映射到数据库或 Shell。

第一阶段工具：

```text
cardpilot.product.list
cardpilot.product.create
cardpilot.product.update
cardpilot.product.publish
cardpilot.product.unpublish
cardpilot.inventory.import
cardpilot.inventory.summary
cardpilot.order.list
cardpilot.order.get
cardpilot.delivery.resend
cardpilot.task.create
cardpilot.task.get
cardpilot.system.health
```

工具返回格式：

```json
{
  "ok": true,
  "tool": "cardpilot.product.publish",
  "risk_level": "medium",
  "requires_confirmation": true,
  "audit_id": "audit_01",
  "resource": {
    "type": "product",
    "id": "prod_01"
  },
  "message": "商品已上架",
  "next_actions": []
}
```

### 7.3 CLI

CLI 应该服务两个场景：

- 开发者本地调试
- 服务器运维自动化

第一阶段命令：

```bash
cardpilot login
cardpilot product list
cardpilot product create
cardpilot product publish
cardpilot inventory import
cardpilot order list
cardpilot system health
cardpilot backup create
```

CLI 不直接访问数据库，统一调用 API。

### 7.4 Skills Adapter

Skills Adapter 用于不同 AI 平台的接入说明。

建议结构：

```text
adapters/
  codex/
    SKILL.md
  claude-code/
    SKILL.md
  cursor/
    README.md
```

Skills 主要写：

- CardPilot 是什么
- 哪些工具可用
- 工具调用边界
- 高风险操作如何确认
- 常见任务流程
- 禁止行为

## 8. 权限与确认机制

### 8.1 Actor 类型

```text
human
api_key
mcp_agent
cli
system
scheduled_task
```

### 8.2 风险等级

```text
low
medium
high
dangerous
```

### 8.3 确认策略

低风险：

```text
查询、读取、健康检查
默认允许
```

中风险：

```text
上架、下架、修改价格、导入库存
需要确认
```

高风险：

```text
删除库存、重发货、重启服务、升级系统
必须确认
```

危险操作：

```text
清空数据、删除数据库、重置系统
默认禁止或二次确认
```

## 9. 数据库初步模型

建议第一阶段表：

```text
users
sessions
api_keys
products
product_variants
inventory_items
inventory_batches
orders
order_items
payments
deliveries
tasks
task_steps
audit_logs
webhook_events
settings
```

后续扩展：

```text
stores
teams
team_members
roles
permissions
plugins
scheduled_jobs
notifications
server_nodes
deployment_records
```

## 10. MVP 开发阶段

### 阶段一：项目骨架

目标：搭出可开发的基础工程。

交付物：

- Next.js 项目
- Prisma 配置
- PostgreSQL 连接
- Redis 连接
- 基础登录
- 基础布局
- API 响应规范
- 审计日志基础结构

### 阶段二：发卡 Core

目标：完成最小发卡闭环。

交付物：

- 商品 CRUD
- 商品上架和下架
- 库存导入
- 库存原子占用
- 订单创建
- 手动支付确认
- 自动发货
- 订单查询

验收标准：

```text
能创建一个商品
能导入 10 条库存
能创建一个订单
能标记订单已支付
能自动发出 1 条库存
重复支付回调不会重复发货
```

### 阶段三：协议层

目标：让外部系统可以稳定操作 CardPilot。

交付物：

- OpenAPI 文档
- API Key 鉴权
- MCP Server 原型
- CLI 原型
- 工具调用审计
- 风险等级标记

验收标准：

```text
Codex 或 Claude Code 可以通过 MCP 查询商品
Agent 可以创建商品
Agent 上架商品前需要确认
Agent 可以导入库存
所有工具调用都有审计记录
```

### 阶段四：部署和运维

目标：让 CardPilot 可以被更容易地自托管。

交付物：

- Dockerfile
- docker-compose.yml
- 环境变量模板
- 初始化脚本
- 健康检查接口
- 数据库备份命令
- 升级说明

验收标准：

```text
一台普通 VPS 可以通过 Docker Compose 启动
启动后能访问后台
健康检查通过
数据库可初始化
```

## 11. API 设计原则

### 11.1 幂等

关键接口必须支持幂等。

典型场景：

- 支付回调
- 自动发货
- 库存导入
- 任务创建
- MCP 工具重试

### 11.2 结构化错误

错误不要只返回字符串。

建议格式：

```json
{
  "ok": false,
  "code": "INVENTORY_NOT_ENOUGH",
  "message": "库存不足",
  "details": {
    "product_id": "prod_01",
    "available": 0
  }
}
```

### 11.3 Dry Run

中高风险操作应该支持 dry run。

示例：

```text
先告诉用户会改什么
用户确认后再执行
```

## 12. 安全方案

### 12.1 敏感数据

需要加密存储：

- 库存内容
- 支付密钥
- API Key
- Webhook Secret
- 服务器凭据

### 12.2 日志脱敏

日志中不能出现：

- 完整卡密
- 完整账号密码
- 支付密钥
- Token
- SSH 密码
- 数据库连接密码

### 12.3 AI 工具边界

AI 工具禁止：

- 直接执行任意 SQL
- 直接执行任意 Shell
- 直接读取库存明文
- 绕过确认机制
- 绕过权限系统
- 直接修改支付状态

支付状态只能由支付模块或具备明确权限的管理操作修改。

## 13. 部署方案

第一阶段使用 Docker Compose。

建议服务：

```text
cardpilot-web
cardpilot-worker
postgres
redis
```

可选服务：

```text
caddy
minio
```

推荐 Caddy 作为反向代理和证书方案，因为它比 Nginx 更适合自动 HTTPS 的初始体验。

## 14. 目录结构建议

```text
cardpilot/
  apps/
    web/
    mcp-server/
    cli/
  packages/
    core/
    database/
    protocol/
    auth/
    audit/
    config/
  adapters/
    codex/
    claude-code/
    cursor/
  docs/
    technical-plan.md
    api.md
    mcp-tools.md
    security.md
  docker/
    docker-compose.yml
```

如果第一阶段想更简单，也可以先用单体结构，后续再拆：

```text
app/
lib/
server/
prisma/
docs/
```

## 15. 第一版页面规划

### 管理端

- 登录页
- 仪表盘
- 商品列表
- 商品编辑
- 库存导入
- 订单列表
- 订单详情
- 发货记录
- AI 操作日志
- 系统设置

### 前台

- 商品列表
- 商品详情
- 下单页
- 支付结果页
- 订单查询页

### Agent 页面

- MCP 接入说明
- API Key 管理
- 工具调用日志
- 风险确认记录

## 16. 关键技术难点

### 16.1 库存并发

多个订单同时购买同一个商品时，必须避免重复发同一条库存。

解决方案：

- 数据库事务
- 行级锁
- 唯一发货记录
- 幂等键

### 16.2 支付回调幂等

支付平台可能重复回调。

解决方案：

- 保存 webhook event
- 对订单支付状态做状态机约束
- 发货流程加幂等锁
- delivery 表加唯一约束

### 16.3 AI 权限边界

AI 容易提出不完整或高风险操作。

解决方案：

- 工具 schema 严格
- 风险等级内置
- 中高风险操作必须确认
- 危险操作默认禁止
- 工具返回可解释结果

### 16.4 兼容多 Agent

不同 AI 平台能力不同。

解决方案：

- 核心协议用 OpenAPI 和 MCP
- Skills 只做适配说明
- CLI 作为通用兜底
- 工具返回保持稳定

## 17. 验收标准

CardPilot 第一版可以认为可用，必须满足：

```text
用户能部署系统
用户能创建商品
用户能导入库存
用户能生成订单
支付成功后能自动发货
用户能查询订单
管理员能查看订单和发货记录
MCP Agent 能查询商品
MCP Agent 能创建商品
MCP Agent 执行中风险操作需要确认
所有 Agent 操作都有审计日志
```

## 18. 路线图

### 0.1 原型版

- 单体应用
- 商品、库存、订单、发货闭环
- 手动支付确认
- OpenAPI 初版
- MCP Server 初版

### 0.2 可自托管版

- Docker Compose
- API Key
- CLI
- 审计日志
- 健康检查
- 备份命令

### 0.3 AI 运营版

- 完整 MCP 工具集
- Codex Skill
- Claude Code Skill
- 工具确认流
- AI 操作日志页面

### 0.4 商用基础版

- 支付渠道扩展
- 多商品类型
- 定时任务
- 通知系统
- 权限系统
- 插件机制雏形

### 1.0 稳定版

- 完整发卡系统
- 完整协议文档
- 稳定 MCP Server
- 稳定 CLI
- 完整安全审计
- 可升级部署方案

## 19. 近期执行清单

建议马上做这几件事：

1. 确定开源协议
2. 初始化 Next.js + Prisma 项目
3. 建立数据库模型草案
4. 实现商品模块
5. 实现库存模块
6. 实现订单和发货状态机
7. 实现 OpenAPI 响应规范
8. 实现 MCP Server 最小工具
9. 写第一版 Docker Compose
10. 写安全边界文档

## 20. 最终判断

CardPilot 最重要的不是“发卡”，也不是“聊天”，而是把发卡系统做成 AI 可以安全操作的开放业务底座。

如果只做传统后台，CardPilot 很容易变成同质化发卡系统。

如果把 CardPilot Protocol、MCP Server、CLI、审计、确认和可恢复性做好，它就会变成一个真正适合 AI 时代的开源基础设施项目。
