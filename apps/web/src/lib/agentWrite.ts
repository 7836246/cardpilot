import { NextResponse } from 'next/server';
import { resolveActor, type Actor } from './auth';
import { Errors } from './errors';
import { issueConfirmation, verifyConfirmation, type RiskLevel } from './confirmation';

export interface WriteRequest {
  action: string;
  risk: RiskLevel;
  /** The significant params the confirmation token is bound to (exclude token/dry_run). */
  params: unknown;
  confirmationToken?: string;
  dryRun?: boolean;
  /** Human-readable description of what will happen, returned in the preview. */
  preview?: unknown;
}

export type WriteDecision =
  | { mode: 'execute'; actor: Actor }
  | { mode: 'confirm'; response: NextResponse };

/**
 * Authorize a state-changing operation for either an admin (UI is the
 * confirmation) or a write-scoped API key / agent (risk-gated):
 *  - dangerous → forbidden
 *  - low       → execute
 *  - medium/high → require a valid confirmation_token; otherwise return a
 *    preview + freshly issued confirmation_token (no execution).
 */
export async function authorizeWrite(req: Request, w: WriteRequest): Promise<WriteDecision> {
  const actor = await resolveActor(req);

  if (actor.type === 'anonymous') throw Errors.unauthorized('需要管理员登录或写权限 API Key');

  // Admin via session: the UI itself is the confirmation step.
  if (actor.type === 'human') return { mode: 'execute', actor };

  // Otherwise it's an API key / agent.
  if (actor.scope !== 'write') throw Errors.forbidden('该 API Key 为只读，无法执行写操作');
  if (w.risk === 'dangerous') throw Errors.forbidden('危险操作默认禁止');
  if (w.risk === 'low') return { mode: 'execute', actor };

  // medium / high require confirmation
  if (w.dryRun || !w.confirmationToken) {
    const token = issueConfirmation(w.action, w.params, w.risk);
    const response = NextResponse.json(
      {
        ok: true,
        dry_run: true,
        action: w.action,
        risk_level: w.risk,
        requires_confirmation: true,
        confirmation_token: token,
        preview: w.preview ?? w.params,
        message: `该操作为 ${w.risk} 风险，需要确认。请在用户同意后，带上 confirmation_token 再次调用。`,
      },
      { status: 200 },
    );
    return { mode: 'confirm', response };
  }

  const v = verifyConfirmation(w.confirmationToken, w.action, w.params);
  if (!v.ok) throw Errors.forbidden(`确认令牌无效：${v.reason}`);
  return { mode: 'execute', actor };
}
