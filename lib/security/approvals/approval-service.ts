import 'server-only';

import { db } from '@/prisma/db';
import { enqueueAuditEvent } from '../audit/outbox/outbox.service';

export async function recordApprovalDecision(params: {
  requestId: string;
  approverId: string;
  approverRole: string;
  approverLevel: number;
  decision: 'APPROVED' | 'REJECTED';
  reason?: string;
}) {
  return db.transaction(async (tx) => {
    const request = await tx.orm.public.AuditApprovalRequest
      .where({ id: params.requestId })
      .first();

    if (!request) throw new Error('APPROVAL_REQUEST_NOT_FOUND');
    if (request.status !== 'PENDING') throw new Error('REQUEST_NOT_PENDING');
    if (request.expiresAt <= new Date()) throw new Error('REQUEST_EXPIRED');
    if (request.requesterId === params.approverId) {
      throw new Error('SELF_APPROVAL_FORBIDDEN');
    }

    const priorDecision = await tx.orm.public.AuditApprovalDecision
      .where({ requestId: request.id, approverId: params.approverId })
      .first();
    if (priorDecision) throw new Error('APPROVER_ALREADY_DECIDED');

    const policyQuery = tx.orm.public.AuditApprovalPolicy.where({ isActive: true });
    const policy = request.policyName
      ? await policyQuery.where({ policyName: request.policyName }).first()
      : await policyQuery.where({ action: request.action }).first();

    if (!policy || params.approverLevel > policy.minRoleLevelApprove) {
      throw new Error('INSUFFICIENT_ROLE_LEVEL');
    }

    await tx.orm.public.AuditApprovalDecision.create({
      requestId: request.id,
      approverId: params.approverId,
      approverRole: params.approverRole,
      approverLevel: params.approverLevel,
      decision: params.decision,
      reason: params.reason ?? null,
    });

    let nextStatus: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING';
    if (params.decision === 'REJECTED') {
      nextStatus = 'REJECTED';
    } else {
      const priorDecisions = await tx.orm.public.AuditApprovalDecision
        .where({ requestId: request.id })
        .all();
      const approvedCount =
        priorDecisions.filter((decision) => decision.decision === 'APPROVED').length + 1;
      const requiredApprovals = policy.requiresDualApproval ? 2 : 1;
      if (approvedCount >= requiredApprovals) nextStatus = 'APPROVED';
    }

    const updated = await tx.orm.public.AuditApprovalRequest
      .where({ id: request.id })
      .update({
        status: nextStatus,
        approvedById: params.decision === 'APPROVED' ? params.approverId : request.approvedById,
        approvedByRole: params.decision === 'APPROVED' ? params.approverRole : request.approvedByRole,
        updatedAt: new Date(),
      });

    await enqueueAuditEvent(tx, {
      eventType: 'APPROVAL_DECISION_RECORDED',
      action: `APPROVAL_${params.decision}`,
      entity: 'AuditApprovalRequest',
      entityId: request.id,
      actorId: params.approverId,
      actorType: 'user',
      roleLevel: params.approverLevel,
      severity: 'WARNING',
      status: 'SUCCESS',
      metadata: { nextStatus, reason: params.reason ?? null },
    });

    return updated;
  });
}
