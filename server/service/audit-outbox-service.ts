import { createHash, randomUUID } from "node:crypto";
import { db } from "@/prisma/db";
import type { AuditJsonValue } from "@/lib/audit/auditlog-types";

const AUDIT_STREAM_ID = "audit-global";
const DEFAULT_MAX_ATTEMPTS = 8;
const DEFAULT_LOCK_SECONDS = 60;

type AuditOutboxRow = {
  id: string;
  eventId: string | null;
  eventType: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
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
  if (error instanceof Error) return error.message.slice(0, 2000);
  if (typeof error === "string") return error.slice(0, 2000);
  try {
    return JSON.stringify(error).slice(0, 2000);
  } catch {
    return "[UNSERIALIZABLE_ERROR]";
  }
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function hashAuditEvent(payload: Record<string, unknown>, previousHash: string | null): string {
  const hashPayload = stableStringify({
    payload,
    previousHash,
  });
  return createHash("sha256").update(hashPayload).digest("hex");
}

async function claimOutboxRows(
  limit: number,
  workerId: string,
): Promise<AuditOutboxRow[]> {
  const lockExpiresAt = new Date(Date.now() + DEFAULT_LOCK_SECONDS * 1000);

  const plan = db.raw.sql`
    WITH candidates AS (
      SELECT id
      FROM audit_outbox
      WHERE processed_at IS NULL
        AND failed_at IS NULL
        AND dead_lettered_at IS NULL
        AND next_attempt_at <= NOW()
        AND (locked_until IS NULL OR locked_until <= NOW())
      ORDER BY created_at
      FOR UPDATE SKIP LOCKED
      LIMIT ${limit}
    ),
    claimed AS (
      UPDATE audit_outbox AS outbox
      SET
        locked_at = NOW(),
        locked_by = ${workerId},
        locked_until = ${lockExpiresAt.toISOString()},
        attempts = attempts + 1
      FROM candidates
      WHERE outbox.id = candidates.id
      RETURNING
        outbox.id,
        outbox.event_id,
        outbox.event_type,
        outbox.schema_version,
        outbox.payload
    )
    SELECT
      id,
      event_id AS "eventId",
      event_type AS "eventType",
      schema_version AS "schemaVersion",
      payload
    FROM claimed
  `.returnsRow({
    id: "pg/uuid@1",
    eventId: "pg/uuid@1",
    eventType: "pg/text@1",
    schemaVersion: "pg/int4@1",
    payload: "pg/jsonb@1",
  }).build();

  return (await db.query(plan)) as AuditOutboxRow[];
}

async function persistAuditEvent(row: AuditOutboxRow): Promise<void> {
  await db.transaction(async (tx) => {
    const lockPlan = tx.raw.sql`
      SELECT pg_advisory_xact_lock(${8_207_614_301}) AS locked
    `.returnsRow({ locked: "pg/bool@1" }).build();
    await tx.query(lockPlan);

    const chainHead = await tx.orm.public.AuditChainHead
      .where({ streamId: AUDIT_STREAM_ID })
      .first();

    const payload = row.payload;
    const previousHash =
      typeof chainHead?.lastHash === "string" ? chainHead.lastHash : null;
    const hash = hashAuditEvent(payload, previousHash);
    const createdAt =
      typeof payload.createdAt === "string"
        ? new Date(payload.createdAt)
        : new Date();
    const nextSequence =
      (chainHead?.sequence ?? BigInt(0)) + BigInt(1);
    const jsonPayload = JSON.parse(
      JSON.stringify(payload),
    ) as AuditJsonValue;

    const auditEventId = row.eventId ?? row.id;

    await tx.orm.public.AuditLog.create({
      id: auditEventId,
      createdAt,
      action: String(payload.action ?? row.eventType),
      entity: payload.entity == null ? null : String(payload.entity),
      entityId: payload.entityId == null ? null : String(payload.entityId),
      userId: payload.userId == null ? null : String(payload.userId),
      actorId: payload.actorId == null ? null : String(payload.actorId),
      actorType: payload.actorType == null ? null : String(payload.actorType),
      actorName: payload.actorName == null ? null : String(payload.actorName),
      actorEmail: payload.actorEmail == null ? null : String(payload.actorEmail),
      impersonatedBy:
        payload.impersonatedBy == null ? null : String(payload.impersonatedBy),
      roleLevel:
        typeof payload.roleLevel === "number" ? payload.roleLevel : 0,
      oldValue: (payload.oldValue as AuditJsonValue) ?? null,
      newValue: (payload.newValue as AuditJsonValue) ?? null,
      metadata: (payload.metadata as AuditJsonValue) ?? null,
      payload: jsonPayload,
      ipAddress: payload.ipAddress == null ? null : String(payload.ipAddress),
      userAgent: payload.userAgent == null ? null : String(payload.userAgent),
      sessionId: payload.sessionId == null ? null : String(payload.sessionId),
      traceId: payload.traceId == null ? null : String(payload.traceId),
      correlationId:
        payload.correlationId == null ? null : String(payload.correlationId),
      requestPath:
        payload.requestPath == null ? null : String(payload.requestPath),
      requestMethod:
        payload.requestMethod == null ? null : String(payload.requestMethod),
      browser: payload.browser == null ? null : String(payload.browser),
      os: payload.os == null ? null : String(payload.os),
      device: payload.device == null ? null : String(payload.device),
      severity: payload.severity as
        | "INFO"
        | "LOW"
        | "WARNING"
        | "ERROR"
        | "CRITICAL",
      status: payload.status == null ? null : String(payload.status),
      success: typeof payload.success === "boolean" ? payload.success : null,
      error: payload.error == null ? null : String(payload.error),
      errorCode:
        payload.errorCode == null ? null : String(payload.errorCode),
      reason: payload.reason == null ? null : String(payload.reason),
      details: payload.details == null ? null : String(payload.details),
      duration:
        typeof payload.duration === "number" ? payload.duration : null,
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

async function markOutboxProcessed(row: AuditOutboxRow): Promise<void> {
  await db.orm.public.AuditOutbox
    .where({ id: row.id })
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
  error: unknown,
): Promise<"retried" | "deadLettered"> {
  const attempts = await db.orm.public.AuditOutbox
    .where({ id: row.id })
    .first();
  const attemptCount = attempts?.attempts ?? 1;
  const exhausted = attemptCount >= DEFAULT_MAX_ATTEMPTS;
  const retryAt = new Date(Date.now() + calculateRetryDelay(attemptCount));

  await db.orm.public.AuditOutbox
    .where({ id: row.id })
    .update({
      failedAt: exhausted ? new Date() : null,
      deadLetteredAt: exhausted ? new Date() : null,
      nextAttemptAt: exhausted ? retryAt : retryAt,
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
      await markOutboxProcessed(row);
      result.processed += 1;
    } catch (error) {
      result.failed += 1;
      const outcome = await markOutboxFailure(row, error);
      result[outcome] += 1;
    }
  }

  return result;
}

export async function enqueueAuditOutbox(
  eventId: string,
  eventType: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await db.orm.public.AuditOutbox.create({
    eventId,
    eventType,
    schemaVersion: 1,
    payload: JSON.parse(JSON.stringify(payload)) as AuditJsonValue,
    attempts: 0,
    nextAttemptAt: new Date(),
  });
}

