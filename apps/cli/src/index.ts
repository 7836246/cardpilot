#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Command } from 'commander';
import { api, fail, login } from './client.js';
import { configPath, loadConfig, saveConfig } from './config.js';

const program = new Command();
program
  .name('cardpilot')
  .description('CardPilot CLI — drives the CardPilot OpenAPI (never touches the DB directly).')
  .version('0.1.0');

function yuan(cents: number): string {
  return `¥${(cents / 100).toFixed(2)}`;
}

// ---------- config / auth ----------

const config = program.command('config').description('查看或修改 CLI 配置');
config
  .command('show')
  .description('显示当前配置（cookie 已隐藏）')
  .action(() => {
    const c = loadConfig();
    console.log(JSON.stringify({ ...c, cookie: c.cookie ? '<set>' : undefined }, null, 2));
    console.log(`(file: ${configPath()})`);
  });
config
  .command('set-url <url>')
  .description('设置 CardPilot API 地址')
  .action((url: string) => {
    saveConfig({ baseUrl: url });
    console.log(`✓ baseUrl = ${url}`);
  });
config
  .command('set-key <apiKey>')
  .description('设置只读 API Key')
  .action((apiKey: string) => {
    saveConfig({ apiKey });
    console.log('✓ apiKey saved');
  });

program
  .command('login')
  .description('管理员登录（保存会话用于写操作）')
  .requiredOption('-u, --username <username>')
  .requiredOption('-p, --password <password>')
  .action(async (opts: { username: string; password: string }) => {
    const ok = await login(opts.username, opts.password);
    if (!ok) {
      console.error('✗ 登录失败：用户名或密码错误');
      process.exit(1);
    }
    console.log('✓ 登录成功，会话已保存');
  });

program
  .command('health')
  .description('健康检查')
  .action(async () => {
    const r = await api('GET', '/api/system/health');
    if (!r.ok) fail(r);
    console.log(`✓ ${r.json.service} ${r.json.status} (db=${r.json.db}, v${r.json.version})`);
  });

program
  .command('metrics')
  .description('运营指标（计数、DB 延迟、运行时长）')
  .action(async () => {
    const r = await api('GET', '/api/system/metrics');
    if (!r.ok) fail(r);
    console.log(JSON.stringify(r.json, null, 2));
  });

// ---------- backup / restore (local, needs DATABASE_URL + pg client tools) ----------

const db = program.command('db').description('数据库备份/恢复（本地执行，需 DATABASE_URL 与 pg_dump/psql）');
db.command('backup')
  .description('用 pg_dump 备份数据库')
  .option('-o, --out <file>', '输出文件')
  .action((opts: { out?: string }) => {
    const url = process.env.DATABASE_URL;
    if (!url) {
      console.error('✗ 需要环境变量 DATABASE_URL');
      process.exit(1);
    }
    const out = opts.out ?? `cardpilot-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`;
    try {
      execFileSync('pg_dump', ['--format=custom', '--file', out, url], { stdio: 'inherit' });
      console.log(`✓ 备份已保存到 ${out}`);
    } catch {
      console.error('✗ 备份失败（请确认已安装 pg_dump 且 DATABASE_URL 可连）');
      process.exit(1);
    }
  });
db.command('restore <file>')
  .description('用 pg_restore 恢复数据库（会覆盖现有数据）')
  .action((file: string) => {
    const url = process.env.DATABASE_URL;
    if (!url) {
      console.error('✗ 需要环境变量 DATABASE_URL');
      process.exit(1);
    }
    try {
      execFileSync('pg_restore', ['--clean', '--if-exists', '--no-owner', '--dbname', url, file], { stdio: 'inherit' });
      console.log('✓ 已恢复');
    } catch {
      console.error('✗ 恢复失败（请确认已安装 pg_restore 且备份文件有效）');
      process.exit(1);
    }
  });

// ---------- products ----------

const product = program.command('product').description('商品管理');
product
  .command('list')
  .option('--status <status>', '按状态过滤')
  .action(async (opts: { status?: string }) => {
    const r = await api('GET', '/api/products' + (opts.status ? `?status=${opts.status}` : ''));
    if (!r.ok) fail(r);
    for (const p of r.json.products as any[]) {
      console.log(`${p.id}  ${yuan(p.priceCents).padStart(9)}  [${p.status}]  库存${p.availableStock}  ${p.name}`);
    }
    console.log(`(${r.json.products.length} 个商品)`);
  });
product
  .command('create')
  .requiredOption('-n, --name <name>')
  .requiredOption('-p, --price <yuan>', '价格（元）')
  .option('-d, --description <text>')
  .option('--publish', '创建后立即上架', false)
  .action(async (opts: { name: string; price: string; description?: string; publish: boolean }) => {
    const r = await api(
      'POST',
      '/api/products',
      { name: opts.name, priceCents: Math.round(Number(opts.price) * 100), description: opts.description },
      { preferCookie: true },
    );
    if (!r.ok) fail(r);
    const id = r.json.product.id;
    console.log(`✓ 已创建商品 ${id}`);
    if (opts.publish) {
      const pr = await api('POST', `/api/products/${id}/transition`, { action: 'publish' }, { preferCookie: true });
      if (!pr.ok) fail(pr);
      console.log('✓ 已上架');
    }
  });
product
  .command('publish <id>')
  .action(async (id: string) => {
    const r = await api('POST', `/api/products/${id}/transition`, { action: 'publish' }, { preferCookie: true });
    if (!r.ok) fail(r);
    console.log('✓ 已上架');
  });
product
  .command('unpublish <id>')
  .action(async (id: string) => {
    const r = await api('POST', `/api/products/${id}/transition`, { action: 'unpublish' }, { preferCookie: true });
    if (!r.ok) fail(r);
    console.log('✓ 已下架');
  });

// ---------- inventory ----------

const inventory = program.command('inventory').description('库存管理');
inventory
  .command('import <productId>')
  .requiredOption('-f, --file <path>', '每行一条库存的文本文件')
  .option('--note <note>')
  .action(async (productId: string, opts: { file: string; note?: string }) => {
    const text = readFileSync(opts.file, 'utf8');
    const r = await api('POST', '/api/inventory/import', { productId, text, note: opts.note }, { preferCookie: true });
    if (!r.ok) fail(r);
    console.log(`✓ 导入 ${r.json.imported} 条，跳过重复 ${r.json.skippedDuplicates} 条`);
  });
inventory
  .command('summary <productId>')
  .action(async (productId: string) => {
    const r = await api('GET', `/api/inventory/summary?productId=${productId}`);
    if (!r.ok) fail(r);
    const s = r.json.summary;
    console.log(`总计 ${s.total} | 可用 ${s.available} | 已发货 ${s.delivered} | 占用 ${s.reserved}`);
  });

// ---------- orders ----------

const order = program.command('order').description('订单查询');
order
  .command('list')
  .option('--status <status>')
  .action(async (opts: { status?: string }) => {
    const r = await api('GET', '/api/orders' + (opts.status ? `?status=${opts.status}` : ''));
    if (!r.ok) fail(r);
    for (const o of r.json.orders as any[]) {
      console.log(`${o.orderNo}  ${yuan(o.totalCents).padStart(9)}  [${o.status}]  ${o.items.map((i: any) => `${i.productName}×${i.quantity}`).join(',')}`);
    }
    console.log(`(${r.json.orders.length} 个订单)`);
  });
order
  .command('get <idOrNo>')
  .action(async (idOrNo: string) => {
    const r = await api('GET', `/api/orders/${idOrNo}`);
    if (!r.ok) fail(r);
    console.log(JSON.stringify(r.json.order, null, 2));
  });

// ---------- ops tasks ----------

const task = program.command('task').description('运维任务（需登录）');
task
  .command('expire-orders')
  .description('取消超时未支付订单（可挂 cron）')
  .option('-m, --minutes <n>', '超时分钟数', '30')
  .action(async (opts: { minutes: string }) => {
    const r = await api('POST', '/api/tasks/expire-orders', { minutes: Number(opts.minutes) }, { preferCookie: true });
    if (!r.ok) fail(r);
    console.log(`✓ 已取消 ${r.json.cancelled} 个超时未支付订单`);
  });

program.parseAsync().catch((e) => {
  console.error('✗', e instanceof Error ? e.message : e);
  process.exit(1);
});
