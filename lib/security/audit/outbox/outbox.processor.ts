import { db } from '@/prisma/db';
import { computeAuditHash } from '../server/audit.hash';

const MAX_ATTEMPTS = 5;
const LOCK_TTL_MS = 60_000;

export async function processAuditOutboxBatch(workerId: string, batchSize = 25) {
  const now = new Date();
  const lockUntil = new Date(now.getTime() + LOCK_TTL_MS);

  // 1. Réclamation atomique des lignes prêtes ou dont le verrou a expiré
  const claimed = await prisma.$queryRaw<
    Array<{
      id: string;
      eventId: string | null;
      eventType: string;
      payload: Record<string, any>;
      attempts: number;
    }>
  >`
    WITH cte AS (
      SELECT id
      FROM audit_outbox
      WHERE "processedAt" IS NULL
        AND "deadLetteredAt" IS NULL
        AND "nextAttemptAt" <= ${now}
        AND ("lockedUntil" IS NULL OR "lockedUntil" < ${now})
      ORDER BY "createdAt" ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE audit_outbox o
    SET
      "lockedAt" = ${now},
      "lockedBy" = ${workerId},
      "lockedUntil" = ${lockUntil},
      attempts = o.attempts + 1
    FROM cte
    WHERE o.id = cte.id
    RETURNING o.id, o."eventId", o."eventType", o.payload, o.attempts
  `;

  let processed = 0;

  for (const row of claimed) {
    try {
      const p = row.payload ?? {};
      const streamId = String(p.entity ?? 'global');

      await prisma.$transaction(async (tx) => {
        // Sérialisation par flux pour éviter les collisions de chaîne SHA-256
        const head = await tx.auditChainHead.upsert({
          where: { streamId },
          update: {},
          create: { streamId, sequence: BigInt(0), lastHash: null },
        });

        const nextSeq = head.sequence + BigInt(1);
        const createdAt = new Date();
        const hash = computeAuditHash({
          streamId,
          sequence: nextSeq.toString(),
          action: String(p.action ?? row.eventType),
          entity: p.entity ?? null,
          entityId: p.entityId ?? null,
          actorId: p.actorId ?? null,
          userId: p.userId ?? null,
          createdAtIso: createdAt.toISOString(),
          oldValue: p.oldValue ?? null,
          newValue: p.newValue ?? null,
          previousHash: head.lastHash,
        });

        const log = await tx.auditLog.create({
          data: {
            createdAt,
            action: String(p.action ?? row.eventType),
            entity: p.entity ?? null,
            entityId: p.entityId ?? null,
            userId: p.userId ?? null,
            actorId: p.actorId ?? null,
            actorType: p.actorType ?? 'USER',
            actorName: p.actorName ?? null,
            actorEmail: p.actorEmail ?? null,
            impersonatedBy: p.impersonatedBy ?? null,
            roleLevel: Number(p.roleLevel ?? 0),
            oldValue: p.oldValue ?? undefined,
            newValue: p.newValue ?? undefined,
            metadata: {
              ...(p.metadata ?? {}),
              outboxEventId: row.eventId,
              streamId,
              sequence: nextSeq.toString(),
            },
            payload: p.payload ?? undefined,
            ipAddress: p.requestContext?.ipAddress ?? null,
            userAgent: p.requestContext?.userAgent ?? null,
            sessionId: p.requestContext?.sessionId ?? null,
            traceId: p.requestContext?.traceId ?? null,
            correlationId: p.requestContext?.correlationId ?? null,
            requestPath: p.requestContext?.requestPath ?? null,
            requestMethod: p.requestContext?.requestMethod ?? null,
            severity: p.severity ?? 'INFO',
            status: p.status ?? 'SUCCESS',
            success: (p.status ?? 'SUCCESS') === 'SUCCESS',
            previousHash: head.lastHash,
            hash,
          },
        });

        await tx.auditChainHead.update({
          where: { streamId },
          data: {
            lastEventId: log.id,
            lastHash: hash,
            sequence: nextSeq,
            updatedAt: new Date(),
          },
        });

        await tx.auditOutbox.update({
          where: { id: row.id },
          data: {
            processedAt: new Date(),
            lockedAt: null,
            lockedBy: null,
            lockedUntil: null,
            lastError: null,
          },
        });
      });

      processed++;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown outbox error';
      const isDead = row.attempts >= MAX_ATTEMPTS;
      const retryDelayMs = Math.min(60_000 * 2 ** row.attempts, 3_600_000);

      await db.auditOutbox.update({
        where: { id: row.id },
        data: {
          failedAt: new Date(),
          deadLetteredAt: isDead ? new Date() : null,
          nextAttemptAt: new Date(Date.now() + retryDelayMs),
          lastError: message.slice(0, 2000),
          lockedAt: null,
          lockedBy: null,
          lockedUntil: null,
        },
      });
    }
  }

  return { claimed: claimed.length, processed };
}
