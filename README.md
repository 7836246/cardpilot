# CardPilot

CardPilot 是一个 AI-native 的开源发卡系统。

它不仅提供虚拟商品售卖、库存管理、订单管理和自动发货能力，还从第一天就为 AI Agent 设计开放协议，让 Codex、Claude Code、Cursor、第三方 Agent 或自研助手都可以通过受控接口安全地部署、管理和运营发卡业务。

一句话：

```text
CardPilot = 开源发卡系统 + AI 可操作协议 + 受控自动化工具层
```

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

计划支持：

- OpenAPI：通用 HTTP API
- MCP Server：给 Codex、Claude Code、Cursor 等 Agent 使用的工具协议
- CLI：给开发者、服务器脚本和自动化流水线使用
- Skills Adapter：给不同 AI 平台提供上下文、规则和最佳实践
- Webhook：对接支付、通知、监控和第三方系统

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

第一阶段不追求功能全面，先跑通最关键链路。

```text
部署 CardPilot
-> 创建商品
-> 导入库存
-> 上架商品
-> 创建订单
-> 支付回调
-> 自动发货
-> 订单查询
-> MCP 工具操作商品和库存
```

MVP 必须包含：

- CardPilot Core
- Web 管理控制台
- 商品模块
- 库存模块
- 订单模块
- 自动发货模块
- 基础支付回调
- OpenAPI
- MCP Server 原型
- CLI 原型
- 审计日志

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

CardPilot 目前处于早期设计阶段。

当前优先级：

1. 确定核心数据模型
2. 确定 OpenAPI 边界
3. 确定 MCP 工具集合
4. 搭建最小发卡系统 Core
5. 完成商品、库存、订单、发货闭环
6. 完成第一个 AI Agent 可操作版本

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
