import { prisma, Prisma, type ActorType, type RiskLevel } from '@cardpilot/db';

const REDACT_KEYS = [
  'password',
  'payload',
  'payloadenc',
  'plaintext',
  'token',
  'querytoken',
  'apikey',
  'api_key',
  'keyhash',
  'secret',
  'authorization',
  'cookie',
];

/** Recursively redact sensitive values so they never land in the audit log. */
function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[truncated]';
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.includes(k.toLowerCase()) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

export interface AuditEntry {
  actorType: ActorType;
  actorId?: string | null;
  action: string;
  resourceType?: string | null;
  resourceId?: string | null;
  riskLevel?: RiskLevel;
  ok?: boolean;
  input?: unknown;
  result?: unknown;
  ip?: string | null;
  userAgent?: string | null;
}

export interface AuditFilter {
  action?: string;
  actorType?: ActorType;
  resourceType?: string;
  riskLevel?: RiskLevel;
  skip?: number;
  take?: number;
}

function auditWhere(f: AuditFilter): Prisma.AuditLogWhereInput {
  const w: Prisma.AuditLogWhereInput = {};
  if (f.action?.trim()) w.action = { contains: f.action.trim(), mode: 'insensitive' };
  if (f.actorType) w.actorType = f.actorType;
  if (f.resourceType?.trim()) w.resourceType = { contains: f.resourceType.trim(), mode: 'insensitive' };
  if (f.riskLevel) w.riskLevel = f.riskLevel;
  return w;
}

export async function listAuditLogs(f: AuditFilter = {}) {
  return prisma.auditLog.findMany({
    where: auditWhere(f),
    orderBy: { createdAt: 'desc' },
    skip: f.skip,
    take: f.take ?? 50,
  });
}

export async function countAuditLogs(f: AuditFilter = {}): Promise<number> {
  return prisma.auditLog.count({ where: auditWhere(f) });
}

export async function writeAudit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorType: entry.actorType,
        actorId: entry.actorId ?? null,
        action: entry.action,
        resourceType: entry.resourceType ?? null,
        resourceId: entry.resourceId ?? null,
        riskLevel: entry.riskLevel ?? 'low',
        ok: entry.ok ?? true,
        inputSnapshot: redact(entry.input) as object | undefined,
        resultSnapshot: redact(entry.result) as object | undefined,
        ip: entry.ip ?? null,
        userAgent: entry.userAgent ?? null,
      },
    });
  } catch (e) {
    // Auditing must never break the main flow.
    console.error('[audit] write failed:', e);
  }
}
