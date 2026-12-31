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
  return db.$transaction(async (tx) => {
    const request = await tx.auditApprovalRequest.findUnique({
      where: { id: params.requestId },
      include: { decisions: true },
    });

    if (!request) throw new Error('APPROVAL_REQUEST_NOT_FOUND');
    if (request.status !== 'PENDING') throw new Error('REQUEST_NOT_PENDING');
    if (request.expiresAt <= new Date()) throw new Error('REQUEST_EXPIRED');
    if (request.requesterId === params.approverId) {
      throw new Error('SELF_APPROVAL_FORBIDDEN');
    }

    const policy = await tx.auditApprovalPolicy.findFirst({
      where: { isActive: true, minRoleLevelApprove: { gte: params.approverLevel } },
    });

    if (!policy || params.approverLevel > policy.minRoleLevelApprove) {
      throw new Error('INSUFFICIENT_ROLE_LEVEL');
    }

    await tx.auditApprovalDecision.create({
      data: {
        requestId: request.id,
        approverId: params.approverId,
        approverRole: params.approverRole,
        approverLevel: params.approverLevel,
        decision: params.decision,
        reason: params.reason ?? null,
      },
    });

    let nextStatus = request.status;
    if (params.decision === 'REJECTED') {
      nextStatus = 'REJECTED';
    } else {
      const approvedCount =
        request.decisions.filter((d) => d.decision === 'APPROVED').length + 1;
      const requiredApprovals = policy.requiresDualApproval ? 2 : 1;
      if (approvedCount >= requiredApprovals) {
        nextStatus = 'APPROVED';
      }
    }

    const updated = await tx.auditApprovalRequest.update({
      where: { id: request.id },
      data: {
        status: nextStatus,
        approvedById: params.decision === 'APPROVED' ? params.approverId : request.approvedById,
        approvedByRole: params.decision === 'APPROVED' ? params.approverRole : request.approvedByRole,
        updatedAt: new Date(),
      },
    });

    await enqueueAuditEvent(tx, {
      eventType: 'APPROVAL_DECISION_RECORDED',
      action: `APPROVAL_${params.decision}`,
      entity: 'AuditApprovalRequest',
      entityId: request.id,
      actorId: params.approverId,
      roleLevel: params.approverLevel,
      severity: 'WARNING',
      metadata: { nextStatus, reason: params.reason ?? null },
    });

    return updated;
  });
}
