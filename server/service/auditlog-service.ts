// server/service/auditlog-service.ts
// ============================================
// SERVICE PRINCIPAL D'AUDIT LOG (DURCI - @prisma/orm-postgres)
// ============================================
import "server-only";

import { db } from "@/prisma/db";
import type {
  AuditJsonValue as JsonValue,
  AuditLogsPageResult,
  AuditLogQuery,
  AuditLogFilter,
  AuditLogStats,
  AuditLogRecord,
  AuditSeverity,
} from "@/lib/audit/auditlog-types";
import {
  AUDIT_STREAM_ID,
  AUDIT_DEFAULT_LIMIT,
  AUDIT_MAX_LIMIT,
  AUDIT_RETENTION_DAYS,
  AUDIT_MAX_PAYLOAD_SIZE,
  AUDIT_SANITIZE_FIELDS,
} from "@/lib/audit/auditlog-constants";
import { generateUUIDv7, isValidUuidV7 } from "@/lib/utils/uuid";
import { currentUser } from "@clerk/nextjs/server";
import { getCurrentUserWithRole } from "@/lib/rbac/rbac-server";
import { enqueueAuditOutbox } from "@/server/service/audit-outbox-service";
import { or } from "@prisma/orm-postgres/orm-client";

// ─────────────────────────────────────────────
// WHITELISTS & TYPES
// ─────────────────────────────────────────────

const VALID_SEVERITIES = ["INFO", "LOW", "WARNING", "ERROR", "CRITICAL"] as const;
const VALID_ACTOR_TYPES = [
  "user",
  "system",
  "webhook",
  "api",
  "service_account",
  "admin",
  "anonymous",
] as const;
const VALID_ORDER_BY = ["createdAt", "severity"] as const;
const VALID_ORDER_DIR = ["asc", "desc"] as const;

const MAX_RETENTION_DAYS = 3650;
const MAX_STATS_DAYS = 3650;

type ActorType = (typeof VALID_ACTOR_TYPES)[number];
type OrderByField = (typeof VALID_ORDER_BY)[number];
type OrderDirection = (typeof VALID_ORDER_DIR)[number];

export interface AuditCreateInput {
  id: string;
  createdAt: Date;
  action: string;
  entity: string | null;
  entityId: string | null;
  userId: string | null;
  actorId: string;
  actorType: ActorType;
  actorName: string | null;
  actorEmail: string | null;
  impersonatedBy: string | null;
  roleLevel: number;
  oldValue: JsonValue;
  newValue: JsonValue;
  metadata: JsonValue;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  traceId: string;
  correlationId: string | null;
  requestPath: string | null;
  requestMethod: string | null;
  reason: string | null;
  status: "FAILED" | "SUCCESS";
  success: boolean;
  error: string | null;
  errorCode: string | null;
  details: string | null;
  severity: AuditSeverity;
  duration: number | null;
}

export interface LogAuditInput {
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
  severity?: AuditSeverity;
  success?: boolean;
  error?: unknown;
  errorCode?: string;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  traceId?: string;
  correlationId?: string;
  requestPath?: string;
  requestMethod?: string;
  details?: string;
  metadata?: Record<string, unknown>;
  duration?: number;
  oldValue?: unknown;
  newValue?: unknown;
}

// ─────────────────────────────────────────────
// CONVERSION JSON SÉCURISÉE
// ─────────────────────────────────────────────

function toJsonValue(value: unknown): JsonValue {
  if (value === null || value === undefined) return null;
  if (
    typeof value === "boolean" ||
    typeof value === "number" ||
    typeof value === "string"
  ) {
    return value;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonValue(item));
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const result: Record<string, JsonValue> = {};
    for (const [key, val] of Object.entries(obj)) {
      result[key] = toJsonValue(val);
    }
    return result;
  }
  return String(value);
}

function toAuditLogRecord(value: unknown): AuditLogRecord {
  const row = value as Record<string, unknown>;
  return {
    ...row,
    id: String(row.id),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    action: String(row.action ?? ""),
    entity: typeof row.entity === "string" ? row.entity : null,
    entityId: typeof row.entityId === "string" ? row.entityId : null,
    userId: typeof row.userId === "string" ? row.userId : null,
    actorId: typeof row.actorId === "string" ? row.actorId : null,
    actorType: typeof row.actorType === "string" ? row.actorType : null,
    actorName: typeof row.actorName === "string" ? row.actorName : null,
    actorEmail: typeof row.actorEmail === "string" ? row.actorEmail : null,
    impersonatedBy: typeof row.impersonatedBy === "string" ? row.impersonatedBy : null,
    roleLevel: typeof row.roleLevel === "number" ? row.roleLevel : null,
    oldValue: toJsonValue(row.oldValue),
    newValue: toJsonValue(row.newValue),
    metadata: toJsonValue(row.metadata),
    payload: toJsonValue(row.payload),
    ipAddress: typeof row.ipAddress === "string" ? row.ipAddress : null,
    userAgent: typeof row.userAgent === "string" ? row.userAgent : null,
    sessionId: typeof row.sessionId === "string" ? row.sessionId : null,
    traceId: typeof row.traceId === "string" ? row.traceId : null,
    correlationId: typeof row.correlationId === "string" ? row.correlationId : null,
    requestPath: typeof row.requestPath === "string" ? row.requestPath : null,
    requestMethod: typeof row.requestMethod === "string" ? row.requestMethod : null,
    browser: typeof row.browser === "string" ? row.browser : null,
    os: typeof row.os === "string" ? row.os : null,
    device: typeof row.device === "string" ? row.device : null,
    severity: String(row.severity ?? "INFO") as AuditSeverity,
    status: typeof row.status === "string" ? row.status : null,
    success: typeof row.success === "boolean" ? row.success : null,
    error: typeof row.error === "string" ? row.error : null,
    errorCode: typeof row.errorCode === "string" ? row.errorCode : null,
    reason: typeof row.reason === "string" ? row.reason : null,
    details: typeof row.details === "string" ? row.details : null,
    duration: typeof row.duration === "number" ? row.duration : null,
    streamId: String(row.streamId ?? AUDIT_STREAM_ID),
    sequence: row.sequence == null ? null : String(row.sequence),
    hash: typeof row.hash === "string" ? row.hash : null,
    previousHash: typeof row.previousHash === "string" ? row.previousHash : null,
  } as AuditLogRecord;
}

// ─────────────────────────────────────────────
// VALIDATIONS STRICTES
// ─────────────────────────────────────────────

const CLERK_USER_ID_REGEX = /^user_[A-Za-z0-9_]{4,128}$/;

function assertValidSeverity(severity: string): asserts severity is AuditSeverity {
  if (!(VALID_SEVERITIES as readonly string[]).includes(severity)) {
    throw new Error(
      `Sévérité invalide "${severity}". Valeurs autorisées : ${VALID_SEVERITIES.join(", ")}`
    );
  }
}

function assertValidUserId(userId: string): void {
  if (typeof userId !== "string" || userId.trim().length === 0) {
    throw new Error("userId invalide : chaîne vide ou non-string");
  }
  const trimmed = userId.trim();
  if (!isValidUuidV7(trimmed) && !CLERK_USER_ID_REGEX.test(trimmed)) {
    throw new Error(
      `userId invalide : format non reconnu (${trimmed.slice(0, 12)}…)`
    );
  }
}

function assertValidActorType(actorType: string): asserts actorType is ActorType {
  if (!(VALID_ACTOR_TYPES as readonly string[]).includes(actorType)) {
    throw new Error(
      `actorType invalide "${actorType}". Valeurs autorisées : ${VALID_ACTOR_TYPES.join(", ")}`
    );
  }
}

function resolveSeverity(severity?: AuditSeverity, success?: boolean): AuditSeverity {
  if (severity !== undefined) {
    assertValidSeverity(severity);
  }
  if (success === false) {
    if (!severity || severity === "INFO" || severity === "WARNING") {
      return "ERROR";
    }
    return severity;
  }
  return severity ?? "INFO";
}

function normalizeErrorMessage(error: unknown): string | null {
  if (error === undefined || error === null) return null;
  if (error instanceof Error) return redactErrorText(error.message).slice(0, 2000);
  if (typeof error === "string") return redactErrorText(error).slice(0, 2000);
  try {
    return redactErrorText(JSON.stringify(error) ?? String(error)).slice(0, 2000);
  } catch {
    return "[UNSERIALIZABLE_ERROR]";
  }
}

function redactErrorText(message: string): string {
  return message
    .replace(/\b(Bearer\s+)\S+/gi, "$1[REDACTED]")
    .replace(/([?&](?:access_token|refresh_token|token|api_key|apikey|secret|password)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(password|token|secret|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]");
}

function clampInt(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const floored = Math.floor(value);
  if (floored < min) return min;
  if (floored > max) return max;
  return floored;
}

// ─────────────────────────────────────────────
// SANITIZATION & TRONCATURE EN UN PASSAGE
// ─────────────────────────────────────────────

const SENSITIVE_KEYS = new Set(
  AUDIT_SANITIZE_FIELDS.map((field) => field.toLowerCase())
);

const MAX_STRING_LEN = 2000;
const MAX_OBJECT_KEYS = 100;
const MAX_ARRAY_LEN = 100;
const MAX_DEPTH = 8;

interface SanitizeOptions {
  maxSerializedChars: number;
  budget: { remainingChars: number; truncated: boolean };
}

function sanitizeNode(
  value: unknown,
  depth: number,
  ancestors: Set<object>,
  opts: SanitizeOptions
): unknown {
  if (opts.budget.remainingChars <= 0) {
    opts.budget.truncated = true;
    return "[TRUNCATED_SIZE]";
  }
  if (depth > MAX_DEPTH) {
    opts.budget.truncated = true;
    return "[TRUNCATED_DEPTH]";
  }

  if (value === null || value === undefined) return value;

  if (typeof value === "boolean" || typeof value === "number") {
    opts.budget.remainingChars -= 8;
    return value;
  }
  if (typeof value === "bigint") {
    const str = value.toString();
    opts.budget.remainingChars -= str.length;
    return str;
  }
  if (typeof value === "string") {
    const allowed = Math.min(MAX_STRING_LEN, Math.max(0, opts.budget.remainingChars));
    if (value.length > allowed) {
      opts.budget.remainingChars = 0;
      opts.budget.truncated = true;
      return `${value.slice(0, allowed)}…[TRUNCATED]`;
    }
    opts.budget.remainingChars -= value.length;
    return value;
  }
  if (typeof value === "function" || typeof value === "symbol") {
    return "[UNSERIALIZABLE]";
  }
  if (value instanceof Date) {
    const iso = Number.isNaN(value.getTime()) ? "[INVALID_DATE]" : value.toISOString();
    opts.budget.remainingChars -= iso.length;
    return iso;
  }
  if (value instanceof Error) {
    const msg = redactErrorText(value.message).slice(0, MAX_STRING_LEN);
    opts.budget.remainingChars -= msg.length + 32;
    return { name: value.name, message: msg, stack: "[REDACTED]" };
  }

  if (value instanceof Map) {
    if (ancestors.has(value)) return "[CIRCULAR_REFERENCE]";
    ancestors.add(value);
    const entries: [unknown, unknown][] = [];
    let count = 0;
    for (const [k, v] of value.entries()) {
      if (count >= MAX_ARRAY_LEN || opts.budget.remainingChars <= 0) {
        opts.budget.truncated = true;
        break;
      }
      entries.push([
        sanitizeNode(k, depth + 1, ancestors, opts),
        sanitizeNode(v, depth + 1, ancestors, opts),
      ]);
      count++;
    }
    ancestors.delete(value);
    return { __type: "Map", entries };
  }

  if (value instanceof Set) {
    if (ancestors.has(value)) return "[CIRCULAR_REFERENCE]";
    ancestors.add(value);
    const values: unknown[] = [];
    let count = 0;
    for (const v of value.values()) {
      if (count >= MAX_ARRAY_LEN || opts.budget.remainingChars <= 0) {
        opts.budget.truncated = true;
        break;
      }
      values.push(sanitizeNode(v, depth + 1, ancestors, opts));
      count++;
    }
    ancestors.delete(value);
    return { __type: "Set", values };
  }

  if (Array.isArray(value)) {
    if (ancestors.has(value)) return "[CIRCULAR_REFERENCE]";
    ancestors.add(value);
    const limit = Math.min(value.length, MAX_ARRAY_LEN);
    const out: unknown[] = [];
    for (let i = 0; i < limit; i++) {
      if (opts.budget.remainingChars <= 0) {
        opts.budget.truncated = true;
        break;
      }
      out.push(sanitizeNode(value[i], depth + 1, ancestors, opts));
    }
    if (value.length > MAX_ARRAY_LEN) {
      opts.budget.truncated = true;
      out.push("[TRUNCATED_ARRAY]");
    }
    ancestors.delete(value);
    return out;
  }

  if (typeof value === "object") {
    if (ancestors.has(value)) return "[CIRCULAR_REFERENCE]";
    ancestors.add(value);
    const out: Record<string, unknown> = {};
    let count = 0;
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (count >= MAX_OBJECT_KEYS) {
        out.__truncatedKeys = true;
        opts.budget.truncated = true;
        break;
      }
      if (opts.budget.remainingChars <= 0) {
        opts.budget.truncated = true;
        break;
      }
      const lowerKey = k.toLowerCase();
      if ([...SENSITIVE_KEYS].some((sensitive) => lowerKey.includes(sensitive))) {
        out[k] = "[REDACTED]";
        opts.budget.remainingChars -= k.length + 12;
      } else {
        opts.budget.remainingChars -= k.length + 4;
        out[k] = sanitizeNode(v, depth + 1, ancestors, opts);
      }
      count++;
    }
    ancestors.delete(value);
    return out;
  }

  return "[UNSUPPORTED]";
}

function sanitizePayload(value: unknown, maxChars: number): JsonValue {
  if (value === undefined || value === null) return null;
  const budget = { remainingChars: maxChars, truncated: false };
  const sanitized = sanitizeNode(value, 0, new Set<object>(), {
    maxSerializedChars: maxChars,
    budget,
  });

  if (!budget.truncated) {
    return toJsonValue(sanitized);
  }

  return toJsonValue({
    __truncated: true,
    __maxChars: maxChars,
    preview: sanitized,
  });
}

function sanitizeMetadata(metadata?: Record<string, unknown>): Record<string, JsonValue> {
  if (!metadata || typeof metadata !== "object") return {};
  const result = sanitizePayload(metadata, AUDIT_MAX_PAYLOAD_SIZE);
  if (result && typeof result === "object" && !Array.isArray(result)) {
    return result as Record<string, JsonValue>;
  }
  return { value: result };
}

// ─────────────────────────────────────────────
// RÉSOLUTION UTILISATEUR
// ─────────────────────────────────────────────

interface ResolvedActor {
  id: string;
  level: number;
  name: string | null;
  email: string | null;
}

async function resolveCurrentActor(): Promise<ResolvedActor | null> {
  try {
    const clerkUser = await currentUser();
    if (clerkUser?.id) {
      assertValidUserId(clerkUser.id);
      const claims = (
        clerkUser as unknown as {
          sessionClaims?: { custom?: { roleLevel?: number | string } } | null;
        }
      ).sessionClaims;
      const rawLevel = claims?.custom?.roleLevel;
      const parsed = Number(rawLevel);
      const level = Number.isFinite(parsed)
        ? Math.min(8, Math.max(0, Math.floor(parsed)))
        : 7;
      const email =
        clerkUser.emailAddresses.find((address) => address.id === clerkUser.primaryEmailAddressId)
          ?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress ?? null;
      const name =
        [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
        clerkUser.username ||
        null;
      return { id: clerkUser.id.trim(), level, name, email };
    }
  } catch (clerkError) {
    console.warn("[audit] Clerk indisponible, tentative fallback RBAC:", clerkError);
  }

  try {
    const rbacData = await getCurrentUserWithRole();
    if (rbacData?.user?.id) {
      assertValidUserId(rbacData.user.id);
      const userSnapshot = rbacData.user as typeof rbacData.user & {
        name?: unknown;
        email?: unknown;
      };
      const level =
        typeof rbacData.user.level === "number" &&
        Number.isFinite(rbacData.user.level)
          ? rbacData.user.level
          : 0;
      return {
        id: rbacData.user.id.trim(),
        level,
        name: typeof userSnapshot.name === "string" ? userSnapshot.name : null,
        email: typeof userSnapshot.email === "string" ? userSnapshot.email : null,
      };
    }
  } catch (rbacError) {
    console.warn("[audit] Fallback RBAC indisponible:", rbacError);
  }

  return null;
}

// ─────────────────────────────────────────────
// ÉCRITURE D'AUDIT (FIRE-AND-FORGET SÉCURISÉ)
// ─────────────────────────────────────────────

export async function logAudit(data: LogAuditInput): Promise<void> {
  try {
    if (!data || typeof data.action !== "string" || data.action.trim().length === 0) {
      throw new Error("logAudit: 'action' doit être une chaîne non vide");
    }
    if (data.action.trim().length > 120) {
      throw new Error("logAudit: 'action' dépasse la limite de 120 caractères");
    }
    if (data.entity && data.entity.length > 60) {
      throw new Error("logAudit: 'entity' dépasse la limite de 60 caractères");
    }
    if (data.entityId && data.entityId.length > 120) {
      throw new Error("logAudit: 'entityId' dépasse la limite de 120 caractères");
    }

    if (data.userId !== undefined) {
      assertValidUserId(data.userId);
    }
    if (data.actorId !== undefined && (data.actorId.trim().length === 0 || data.actorId.length > 120)) {
      throw new Error("actorId doit contenir entre 1 et 120 caractères.");
    }
    if (data.actorType !== undefined) {
      assertValidActorType(data.actorType);
    }

    const isNonUserActor =
      data.actorType === "system" ||
      data.actorType === "webhook" ||
      data.actorType === "api" ||
      data.actorType === "service_account";
    const severity = resolveSeverity(data.severity, data.success);
    const resolvedActor = isNonUserActor ? null : await resolveCurrentActor();

    const explicitUserId = data.userId?.trim() ?? null;
    const effectiveUserId = explicitUserId ?? (isNonUserActor ? null : resolvedActor?.id ?? null);
    const effectiveActorId =
      data.actorId?.trim() ?? (isNonUserActor ? null : resolvedActor?.id ?? explicitUserId);
    const effectiveRoleLevel =
      typeof data.roleLevel === "number" &&
      Number.isFinite(data.roleLevel) &&
      data.roleLevel > 0
        ? Math.min(8, Math.floor(data.roleLevel))
        : resolvedActor?.level ?? 0;

    const actorType: ActorType = data.actorType ?? (effectiveActorId ? "user" : "anonymous");

    const traceId =
      typeof data.traceId === "string" && data.traceId.trim().length > 0
        ? data.traceId.trim().slice(0, 120)
        : generateUUIDv7();

    const sanitizedMeta = sanitizeMetadata(data.metadata);
    const metadataPayload: Record<string, JsonValue> = {
      ...sanitizedMeta,
      __auditSeverity: severity,
      ...(typeof data.duration === "number" && Number.isFinite(data.duration)
        ? { duration: data.duration }
        : {}),
    };

    const payload: AuditCreateInput = {
      id: generateUUIDv7(),
      createdAt: new Date(),
      action: data.action.trim(),
      entity: data.entity ?? null,
      entityId: data.entityId ?? null,
      userId: effectiveUserId,
      actorId: effectiveActorId ?? "anonymous",
      actorType,
      actorName: data.actorName?.trim().slice(0, 255) || resolvedActor?.name || null,
      actorEmail: data.actorEmail?.trim().slice(0, 255) || resolvedActor?.email || null,
      impersonatedBy: data.impersonatedBy ?? null,
      roleLevel: effectiveRoleLevel,
      oldValue: sanitizePayload(data.oldValue, AUDIT_MAX_PAYLOAD_SIZE),
      newValue: sanitizePayload(data.newValue, AUDIT_MAX_PAYLOAD_SIZE),
      metadata: metadataPayload,
      ipAddress: data.ipAddress?.slice(0, 45) ?? null,
      userAgent: data.userAgent ? redactErrorText(data.userAgent).slice(0, 2000) : null,
      sessionId: data.sessionId?.slice(0, 120) ?? null,
      traceId,
      correlationId: data.correlationId?.trim().slice(0, 120) ?? null,
      requestPath: data.requestPath?.trim().slice(0, 500) ?? null,
      requestMethod: data.requestMethod?.trim().slice(0, 10) ?? null,
      reason: data.reason ? redactErrorText(data.reason).slice(0, 2000) : null,
      status: data.success === false ? "FAILED" : "SUCCESS",
      success: data.success ?? true,
      error: normalizeErrorMessage(data.error),
      errorCode: data.errorCode ? redactErrorText(data.errorCode).slice(0, 60) : null,
      details: data.details ? redactErrorText(data.details).slice(0, 2000) : null,
      severity,
      duration:
        typeof data.duration === "number" && Number.isFinite(data.duration)
          ? Math.min(2_147_483_647, Math.max(0, Math.floor(data.duration)))
          : null,
    };

    await enqueueAuditOutbox(
      payload.id,
      payload.action,
      payload as unknown as Record<string, unknown>,
    );
  } catch (error) {
    const errorMsg = normalizeErrorMessage(error);
    const actionLabel =
      typeof data?.action === "string" ? data.action.slice(0, 50) : "unknown";
    if (errorMsg) {
      console.error(
        "[audit] Échec d'enregistrement logAudit",
        `action:${actionLabel}`,
        `{message:${errorMsg}}`
      );
    } else {
      console.error("[audit] Échec d'enregistrement logAudit", error);
    }
  }
}

// ─────────────────────────────────────────────
// LECTURE PAGINÉE
// ─────────────────────────────────────────────

export async function getAuditLogs(
  query: AuditLogQuery = {}
): Promise<AuditLogsPageResult> {
  const page = clampInt(query.page, 1, 1, 1_000_000);
  const limit = clampInt(query.limit, AUDIT_DEFAULT_LIMIT, 1, AUDIT_MAX_LIMIT);

  const fallback: AuditLogsPageResult = {
    logs: [],
    total: 0,
    page,
    limit,
    totalPages: 0,
  };

  try {
    const filter: AuditLogFilter = query.filter ?? {};

    if (filter.severity !== undefined) {
      assertValidSeverity(filter.severity);
    }
    if (filter.userId !== undefined) {
      assertValidUserId(filter.userId);
    }

    const safeOrderBy: OrderByField = (VALID_ORDER_BY as readonly string[]).includes(
      query.orderBy ?? ""
    )
      ? (query.orderBy as OrderByField)
      : "createdAt";

    const safeOrderDir: OrderDirection = (VALID_ORDER_DIR as readonly string[]).includes(
      query.orderDirection ?? ""
    )
      ? (query.orderDirection as OrderDirection)
      : "desc";

    const startDate = filter.startDate ? new Date(filter.startDate) : undefined;
    const endDate = filter.endDate ? new Date(filter.endDate) : undefined;
    if (startDate && Number.isNaN(startDate.getTime())) {
      throw new Error("Date de début invalide.");
    }
    if (endDate && Number.isNaN(endDate.getTime())) {
      throw new Error("Date de fin invalide.");
    }
    if (startDate && endDate && startDate > endDate) {
      throw new Error("La date de début doit précéder la date de fin.");
    }

    // Compose filters in PostgreSQL. Never load the audit table to paginate or
    // search it in application memory.
    let collection: any = db.orm.public.AuditLog;
    const exactFilters: Record<string, unknown> = {
      userId: filter.userId?.trim(),
      actorId: filter.actorId?.trim(),
      actorName: filter.actorName?.trim(),
      actorEmail: filter.actorEmail?.trim(),
      action: filter.action?.trim(),
      entity: filter.entity?.trim(),
      entityId: filter.entityId?.trim(),
      ipAddress: filter.ipAddress?.trim(),
      traceId: filter.traceId?.trim(),
      correlationId: filter.correlationId?.trim(),
      actorType: filter.actorType?.trim(),
      severity: filter.severity,
      status: filter.status,
      success: filter.success,
    };
    for (const [field, value] of Object.entries(exactFilters)) {
      if (value !== undefined && value !== "") {
        collection = collection.where({ [field]: value });
      }
    }
    if (startDate) {
      collection = collection.where((audit: any) => audit.createdAt.gte(startDate));
    }
    if (endDate) {
      collection = collection.where((audit: any) => audit.createdAt.lte(endDate));
    }
    if (filter.search?.trim()) {
      const pattern = `%${filter.search.trim().slice(0, 200).replace(/[\\%_]/g, "\\$&")}%`;
      collection = collection.where((audit: any) =>
        or(
          audit.action.ilike(pattern),
          audit.entity.ilike(pattern),
          audit.entityId.ilike(pattern),
          audit.userId.ilike(pattern),
          audit.actorId.ilike(pattern),
          audit.actorName.ilike(pattern),
          audit.actorEmail.ilike(pattern),
          audit.ipAddress.ilike(pattern),
          audit.traceId.ilike(pattern),
          audit.correlationId.ilike(pattern),
        ),
      );
    }

    const countQuery = collection.aggregate((aggregate: any) => ({
      total: aggregate.count(),
    }));
    const orderDirection = safeOrderDir === "asc";
    const pageQuery = collection
      .orderBy(
        safeOrderBy === "severity"
          ? [
              (audit: any) => (orderDirection ? audit.severity.asc() : audit.severity.desc()),
              (audit: any) => (orderDirection ? audit.createdAt.asc() : audit.createdAt.desc()),
              (audit: any) => (orderDirection ? audit.id.asc() : audit.id.desc()),
            ]
          : [
              (audit: any) => (orderDirection ? audit.createdAt.asc() : audit.createdAt.desc()),
              (audit: any) => (orderDirection ? audit.id.asc() : audit.id.desc()),
            ],
      )
      .limit(limit)
      .offset((page - 1) * limit);
    const [countResult, logs] = await Promise.all([
      countQuery,
      pageQuery.all(),
    ]);
    const total = Number(countResult.total ?? 0);

    return {
      logs: (logs as unknown[]).map(toAuditLogRecord),
      total,
      page,
      limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  } catch (error) {
    console.error("[audit] Erreur dans getAuditLogs:", error);
    return fallback;
  }
}

// ─────────────────────────────────────────────
// STATISTIQUES AGRÉGÉES
// ─────────────────────────────────────────────

export async function getAuditStats(days = 30): Promise<AuditLogStats> {
  const empty: AuditLogStats = {
    total: 0,
    byAction: {},
    byEntity: {},
    bySeverity: {},
    byDay: [],
  };

  try {
    const safeDays = clampInt(days, 30, 1, MAX_STATS_DAYS);
    const startDate = new Date();
    startDate.setUTCDate(startDate.getUTCDate() - safeDays);
    const byAction: Record<string, number> = {};
    const byEntity: Record<string, number> = {};
    const bySeverity: Record<string, number> = {};
    const collection = db.orm.public.AuditLog.where((audit) =>
      audit.createdAt.gte(startDate),
    );
    const [totals, actions, entities, severities, dayRows] = await Promise.all([
      collection.aggregate((aggregate) => ({ total: aggregate.count() })),
      collection.groupBy("action").aggregate((aggregate) => ({ count: aggregate.count() })),
      collection.groupBy("entity").aggregate((aggregate) => ({ count: aggregate.count() })),
      collection.groupBy("severity").aggregate((aggregate) => ({ count: aggregate.count() })),
      db.raw.sql`
        SELECT
          to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS "date",
          COUNT(*)::int4 AS "count"
        FROM "public"."audit_log"
        WHERE "createdAt" >= ${startDate.toISOString()}::timestamptz
        GROUP BY date_trunc('day', "createdAt")
        ORDER BY date_trunc('day', "createdAt")
      `.returnsRow({ date: "pg/text@1", count: "pg/int4@1" }).build(),
    ]);

    for (const row of actions as Array<{ action: string; count: number }>) {
      byAction[row.action] = row.count;
    }
    for (const row of entities as Array<{ entity: string | null; count: number }>) {
      if (row.entity) byEntity[row.entity] = row.count;
    }
    for (const row of severities as Array<{ severity: string; count: number }>) {
      bySeverity[row.severity] = row.count;
    }
    const byDay = (await db.query(dayRows)) as Array<{ date: string; count: number }>;

    return {
      total: totals.total,
      byAction,
      byEntity,
      bySeverity,
      byDay,
    };
  } catch (error) {
    console.error("[audit] Erreur dans getAuditStats:", error);
    return empty;
  }
}

// ─────────────────────────────────────────────
// CONSERVATION (fail closed until an archive contract exists)
// ─────────────────────────────────────────────
export async function cleanupOldAuditLogs(
  retentionDays = AUDIT_RETENTION_DAYS
): Promise<{ archived: number; deleted: number }> {
  clampInt(retentionDays, AUDIT_RETENTION_DAYS, 1, MAX_RETENTION_DAYS);
  throw new Error(
    "Audit retention is disabled until chain-aware archive verification and an approved purge workflow are implemented."
  );
}
