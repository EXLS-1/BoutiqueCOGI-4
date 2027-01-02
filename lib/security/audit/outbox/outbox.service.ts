import { generateUUIDv7 } from '@/lib/utils/uuid';
import { redactSensitiveData } from '../server/audit.redaction';
import type { AuditJsonValue } from '@/lib/audit/audit.types';
import { db } from '@/prisma/db';
import { enqueueAuditOutboxInTransaction } from '@/server/service/audit-outbox-service';

export interface EnqueueAuditInput {
  eventId?: string;
  createdAt?: string;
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
  error?: string;
  errorCode?: string;
  reason?: string;
  details?: string;
  duration?: number;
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
  tx: Pick<typeof db, 'orm'>,
  input: EnqueueAuditInput,
) {
  const eventId = input.eventId ?? generateUUIDv7();
  const safePayload = redactSensitiveData({
    ...input,
    createdAt: input.createdAt ?? new Date().toISOString(),
    ...input.requestContext,
    oldValue: input.oldValue ?? null,
    newValue: input.newValue ?? null,
    metadata: input.metadata ?? {},
    payload: input.payload ?? {},
  });

  return enqueueAuditOutboxInTransaction(
    tx,
    eventId,
    input.eventType,
    {
      ...(safePayload as Record<string, unknown>),
    },
    input.schemaVersion ?? 1,
  );
}
