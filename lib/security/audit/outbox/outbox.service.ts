import { generateUUIDv7 } from '@/lib/utils/uuid';
import { db } from '@/prisma/db';
import { redactSensitiveData } from '../server/audit.redaction';

export interface EnqueueAuditInput {
  eventType: string;
  schemaVersion?: number;
  action: string;
  entity?: string;
  entityId?: string;
  userId?: string;
  actorId?: string;
  actorType?: string;
  actorName?: string;
  actorEmail?: string;
  impersonatedBy?: string;
  roleLevel?: number;
  severity?: 'INFO' | 'LOW' | 'WARNING' | 'ERROR' | 'CRITICAL';
  status?: 'SUCCESS' | 'FAILED' | 'PENDING';
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  requestContext?: {
    ipAddress?: string;
    userAgent?: string;
    sessionId?: string;
    traceId?: string;
    correlationId?: string;
    requestPath?: string;
    requestMethod?: string;
  };
}

export async function enqueueAuditEvent(
  tx: db.TransactionClient,
  input: EnqueueAuditInput,
) {
  const eventId = generateUUIDv7();
  const safePayload = redactSensitiveData({
    ...input,
    oldValue: input.oldValue ?? null,
    newValue: input.newValue ?? null,
    metadata: input.metadata ?? {},
    payload: input.payload ?? {},
  });

  return tx.auditOutbox.create({
    data: {
      eventId,
      eventType: input.eventType,
      schemaVersion: input.schemaVersion ?? 1,
      payload: safePayload as db.InputJsonValue,
      attempts: 0,
      nextAttemptAt: new Date(),
    },
  });
}
