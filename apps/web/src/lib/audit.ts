import { prisma, type ActorType, type RiskLevel } from '@cardpilot/db';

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
