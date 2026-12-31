import "server-only";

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

function hashAuditEvent(
  row: AuditOutboxRow,
  previousHash: string | null,
): string {
  const hashPayload = stableStringify({
    eventId: row.eventId ?? row.id,
    eventType: row.eventType,
    schemaVersion: row.schemaVersion,
    payload: row.payload,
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
        "lockedUntil" = ${lockExpiresAt},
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
    const hash = hashAuditEvent(row, previousHash);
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

export async function enqueueAuditOutbox(
  eventId: string,
  eventType: string,
  payload: Record<string, unknown>,
): Promise<void> {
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

  await db.orm.public.AuditOutbox.where({ eventId }).upsert({
    create: {
      eventId,
      eventType: normalizedEventType,
      schemaVersion: 1,
      payload: JSON.parse(serializedPayload) as AuditJsonValue,
      attempts: 0,
      nextAttemptAt: new Date(),
    },
    // Re-enqueueing the same stable event id must not rewrite its evidence.
    update: { eventId },
  });
}

