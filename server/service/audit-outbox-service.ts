import "server-only";

import { randomUUID } from "node:crypto";
import { db } from "@/prisma/db";
import type { AuditJsonValue } from "@/lib/audit/audit.types";
import { AUDIT_HASH_VERSION, AUDIT_STREAM_ID, OUTBOX_MAX_ATTEMPTS } from "@/lib/audit/audit.constants";
import { computeAuditHash } from "@/lib/security/audit/server/audit.hash";
import { redactSensitiveData } from "@/lib/security/audit/server/audit.redaction";

const DEFAULT_MAX_ATTEMPTS = OUTBOX_MAX_ATTEMPTS;
const DEFAULT_LOCK_SECONDS = 60;

type AuditOutboxRow = {
  id: string;
  eventId: string | null;
  eventType: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
  attempts: number;
};

type ProcessOptions = {
  limit?: number;
  workerId?: string;
};

type ProcessResult = {
  processed: number;
  failed: number;
  retried: number;
  deadLettered: number;
};

function clampLimit(value: number | undefined): number {
  if (!Number.isFinite(value)) return 25;
  return Math.min(100, Math.max(1, Math.floor(value!)));
}

function calculateRetryDelay(attempts: number): number {
  const seconds = Math.min(60 * 60, 5 * 2 ** Math.max(0, attempts - 1));
  return seconds * 1000;
}

function normalizeError(error: unknown): string {
  const redact = (message: string) => message
    .replace(/\b(Bearer\s+)\S+/gi, "$1[REDACTED]")
    .replace(/([?&](?:access_token|refresh_token|token|api_key|apikey|secret|password)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(password|token|secret|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]");
  if (error instanceof Error) return redact(error.message).slice(0, 2000);
  if (typeof error === "string") return redact(error).slice(0, 2000);
  try {
    return redact(JSON.stringify(error) ?? String(error)).slice(0, 2000);
  } catch {
    return "[UNSERIALIZABLE_ERROR]";
  }
}

async function claimOutboxRows(
  limit: number,
  workerId: string,
): Promise<AuditOutboxRow[]> {
  const lockExpiresAt = new Date(Date.now() + DEFAULT_LOCK_SECONDS * 1000);

  const plan = db.raw.sql`
    WITH candidates AS (
      SELECT id
      FROM "public"."audit_outbox"
      WHERE "processedAt" IS NULL
        AND "failedAt" IS NULL
        AND "deadLetteredAt" IS NULL
        AND "nextAttemptAt" <= NOW()
        AND ("lockedUntil" IS NULL OR "lockedUntil" <= NOW())
      ORDER BY "createdAt"
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    ),
    claimed AS (
      UPDATE "public"."audit_outbox" AS outbox
      SET
        "lockedAt" = NOW(),
        "lockedBy" = ${workerId},
        "lockedUntil" = ${lockExpiresAt.toISOString()}::timestamptz,
        "attempts" = outbox."attempts" + 1
      FROM candidates
      WHERE outbox."id" = candidates.id
      RETURNING
        outbox."id",
        outbox."eventId",
        outbox."eventType",
        outbox."schemaVersion",
        outbox."attempts",
        outbox."payload"
    )
    SELECT
      "id",
      "eventId",
      "eventType",
      "schemaVersion",
      "attempts",
      "payload"
    FROM claimed
  `.returnsRow({
    id: "pg/uuid@1",
    eventId: "pg/uuid@1",
    eventType: "pg/text@1",
    schemaVersion: "pg/int4@1",
    attempts: "pg/int4@1",
    payload: "pg/jsonb@1",
  }).build();

  return (await db.query(plan)) as AuditOutboxRow[];
}

async function persistAuditEvent(row: AuditOutboxRow): Promise<void> {
  await db.transaction(async (tx) => {
    const lockPlan = tx.raw.sql`
      SELECT pg_advisory_xact_lock(hashtext(${AUDIT_STREAM_ID})) IS NULL AS locked
    `.returnsRow({ locked: "pg/bool@1" }).build();
    await tx.query(lockPlan);

    const existing = await tx.orm.public.AuditLog
      .where({ id: row.eventId ?? row.id })
      .first();

    // The worker may have committed AuditLog and crashed before marking the
    // outbox row. The stable event id makes that retry an acknowledged success.
    if (existing) return;

    const chainHead = await tx.orm.public.AuditChainHead
      .where({ streamId: AUDIT_STREAM_ID })
      .first();

    const payload = row.payload;
    const previousHash =
      typeof chainHead?.lastHash === "string" ? chainHead.lastHash : null;
    const requestedCreatedAt =
      typeof payload.createdAt === "string" || payload.createdAt instanceof Date
        ? new Date(payload.createdAt)
        : new Date();
    const createdAt = Number.isNaN(requestedCreatedAt.getTime())
      ? new Date()
      : requestedCreatedAt;
    const nextSequence =
      (chainHead?.sequence ?? BigInt(0)) + BigInt(1);
    const jsonPayload = JSON.parse(
      JSON.stringify(payload),
    ) as AuditJsonValue;

    const auditEventId = row.eventId ?? row.id;
    const metadata = {
      ...((payload.metadata as Record<string, AuditJsonValue> | null) ?? {}),
      auditHashVersion: AUDIT_HASH_VERSION,
      auditSchemaVersion: row.schemaVersion,
    };
    const rawSeverity = String(payload.severity ?? "INFO");
    const severity = ["INFO", "LOW", "WARNING", "ERROR", "CRITICAL"].includes(rawSeverity)
      ? rawSeverity as "INFO" | "LOW" | "WARNING" | "ERROR" | "CRITICAL"
      : "INFO";
    const event = {
      id: auditEventId,
      createdAt,
      action: String(payload.action ?? row.eventType).slice(0, 120),
      entity: payload.entity == null ? null : String(payload.entity).slice(0, 60),
      entityId: payload.entityId == null ? null : String(payload.entityId).slice(0, 120),
      userId: payload.userId == null ? null : String(payload.userId).slice(0, 120),
      actorId: payload.actorId == null ? "anonymous" : String(payload.actorId).slice(0, 120),
      actorType: payload.actorType == null ? null : String(payload.actorType).slice(0, 40),
      actorName: payload.actorName == null ? null : String(payload.actorName).slice(0, 255),
      actorEmail: payload.actorEmail == null ? null : String(payload.actorEmail).slice(0, 255),
      impersonatedBy: payload.impersonatedBy == null ? null : String(payload.impersonatedBy).slice(0, 120),
      roleLevel: typeof payload.roleLevel === "number" && Number.isFinite(payload.roleLevel)
        ? Math.min(8, Math.max(0, Math.floor(payload.roleLevel)))
        : 0,
      oldValue: (payload.oldValue as AuditJsonValue) ?? null,
      newValue: (payload.newValue as AuditJsonValue) ?? null,
      metadata: metadata as AuditJsonValue,
      payload: jsonPayload,
      ipAddress: payload.ipAddress == null ? null : String(payload.ipAddress).slice(0, 45),
      userAgent: payload.userAgent == null ? null : String(payload.userAgent).slice(0, 2000),
      sessionId: payload.sessionId == null ? null : String(payload.sessionId).slice(0, 120),
      traceId: payload.traceId == null ? null : String(payload.traceId).slice(0, 120),
      correlationId: payload.correlationId == null ? null : String(payload.correlationId).slice(0, 120),
      requestPath: payload.requestPath == null ? null : String(payload.requestPath).slice(0, 500),
      requestMethod: payload.requestMethod == null ? null : String(payload.requestMethod).slice(0, 10),
      browser: payload.browser == null ? null : String(payload.browser).slice(0, 120),
      os: payload.os == null ? null : String(payload.os).slice(0, 120),
      device: payload.device == null ? null : String(payload.device).slice(0, 120),
      severity,
      status: payload.status == null ? null : String(payload.status).slice(0, 20),
      success: typeof payload.success === "boolean" ? payload.success : null,
      error: payload.error == null ? null : String(payload.error).slice(0, 2000),
      errorCode: payload.errorCode == null ? null : String(payload.errorCode).slice(0, 60),
      reason: payload.reason == null ? null : String(payload.reason).slice(0, 2000),
      details: payload.details == null ? null : String(payload.details).slice(0, 2000),
      duration: typeof payload.duration === "number" && Number.isFinite(payload.duration)
        ? Math.min(2_147_483_647, Math.max(0, Math.floor(payload.duration)))
        : null,
    };
    const hash = computeAuditHash({
      ...event,
      streamId: AUDIT_STREAM_ID,
      sequence: nextSequence,
      previousHash,
    });

    await tx.orm.public.AuditLog.create({
      ...event,
      streamId: AUDIT_STREAM_ID,
      sequence: nextSequence,
      hash,
      previousHash,
    });

    if (chainHead) {
      await tx.orm.public.AuditChainHead
        .where({ id: chainHead.id })
        .update({
          lastEventId: auditEventId,
          lastHash: hash,
          sequence: nextSequence,
          updatedAt: new Date(),
        });
    } else {
      await tx.orm.public.AuditChainHead.create({
        streamId: AUDIT_STREAM_ID,
        lastEventId: auditEventId,
        lastHash: hash,
        sequence: nextSequence,
        updatedAt: new Date(),
      });
    }
  });
}

async function markOutboxProcessed(
  row: AuditOutboxRow,
  workerId: string,
): Promise<void> {
  await db.orm.public.AuditOutbox
    .where({ id: row.id, lockedBy: workerId })
    .update({
      processedAt: new Date(),
      failedAt: null,
      deadLetteredAt: null,
      lockedAt: null,
      lockedBy: null,
      lockedUntil: null,
      lastError: null,
    });
}

async function markOutboxFailure(
  row: AuditOutboxRow,
  workerId: string,
  error: unknown,
): Promise<"retried" | "deadLettered"> {
  const attemptCount = row.attempts;
  const exhausted = attemptCount >= DEFAULT_MAX_ATTEMPTS;
  const retryAt = new Date(Date.now() + calculateRetryDelay(attemptCount));

  await db.orm.public.AuditOutbox
    .where({ id: row.id, lockedBy: workerId })
    .update({
      failedAt: exhausted ? new Date() : null,
      deadLetteredAt: exhausted ? new Date() : null,
      nextAttemptAt: retryAt,
      lockedAt: null,
      lockedBy: null,
      lockedUntil: null,
      lastError: normalizeError(error),
    });

  return exhausted ? "deadLettered" : "retried";
}

export async function processAuditOutbox(
  options: ProcessOptions = {},
): Promise<ProcessResult> {
  const limit = clampLimit(options.limit);
  const workerId =
    options.workerId?.trim() || `audit-worker:${process.pid}:${randomUUID()}`;
  const rows = await claimOutboxRows(limit, workerId);
  const result: ProcessResult = {
    processed: 0,
    failed: 0,
    retried: 0,
    deadLettered: 0,
  };

  for (const row of rows) {
    try {
      await persistAuditEvent(row);
      await markOutboxProcessed(row, workerId);
      result.processed += 1;
    } catch (error) {
      result.failed += 1;
      const outcome = await markOutboxFailure(row, workerId, error);
      result[outcome] += 1;
    }
  }

  return result;
}

type AuditOutboxTransaction = Pick<typeof db, "orm">;

export async function enqueueAuditOutboxInTransaction(
  tx: AuditOutboxTransaction,
  eventId: string,
  eventType: string,
  payload: Record<string, unknown>,
  schemaVersion = 1,
) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)) {
    throw new Error("Audit outbox eventId must be a valid UUID.");
  }
  const normalizedEventType = eventType.trim();
  if (!normalizedEventType || normalizedEventType.length > 120) {
    throw new Error("Audit outbox eventType must be a non-empty value of at most 120 characters.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Audit outbox payload must be a JSON object.");
  }
  let serializedPayload: string;
  try {
    const serialized = JSON.stringify(payload);
    if (typeof serialized !== "string") {
      throw new Error("payload is not JSON serializable");
    }
    serializedPayload = serialized;
  } catch {
    throw new Error("Audit outbox payload must be serializable JSON.");
  }
  if (Buffer.byteLength(serializedPayload, "utf8") > 64 * 1024) {
    throw new Error("Audit outbox payload exceeds the 64 KB limit.");
  }

  const redactedPayload = redactSensitiveData(JSON.parse(serializedPayload));
  if (!redactedPayload || typeof redactedPayload !== "object" || Array.isArray(redactedPayload)) {
    throw new Error("Audit outbox payload must remain a JSON object after redaction.");
  }
  const safeSerializedPayload = JSON.stringify(redactedPayload);
  if (Buffer.byteLength(safeSerializedPayload, "utf8") > 64 * 1024) {
    throw new Error("Redacted audit outbox payload exceeds the 64 KB limit.");
  }

  return tx.orm.public.AuditOutbox.where({ eventId }).upsert({
    create: {
      eventId,
      eventType: normalizedEventType,
      schemaVersion,
      payload: JSON.parse(safeSerializedPayload) as AuditJsonValue,
      attempts: 0,
      nextAttemptAt: new Date(),
    },
    // Re-enqueueing the same stable event id must not rewrite its evidence.
    update: { eventId },
  });
}

/** Enqueue an event outside a business transaction when eventual delivery is acceptable. */
export async function enqueueAuditOutbox(
  eventId: string,
  eventType: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await db.transaction((tx) => enqueueAuditOutboxInTransaction(tx, eventId, eventType, payload));
}

