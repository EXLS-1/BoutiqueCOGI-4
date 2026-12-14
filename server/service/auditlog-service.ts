// server/service/auditlog-service.ts
// ============================================
// SERVICE PRINCIPAL D'AUDIT LOG (DURCI - @prisma/orm-postgres)
// ============================================
"use server";

import { db } from "@/prisma/db";
import type {
  AuditLogQuery,
  AuditLogFilter,
  AuditLogStats,
  AuditSeverity,
} from "@/lib/audit/auditlog-types";
import {
  AUDIT_DEFAULT_LIMIT,
  AUDIT_MAX_LIMIT,
  AUDIT_RETENTION_DAYS,
  AUDIT_MAX_PAYLOAD_SIZE,
  AUDIT_SANITIZE_FIELDS,
} from "@/lib/audit/auditlog-constants";
import { generateUUIDv7, isValidUuidV7 } from "@/lib/utils/uuid";
import { currentUser } from "@clerk/nextjs/server";
import { getCurrentUserWithRole } from "@/lib/rbac/rbac";

// ─────────────────────────────────────────────
// WHITELISTS & TYPES
// ─────────────────────────────────────────────

const VALID_SEVERITIES = ["INFO", "WARNING", "ERROR", "CRITICAL"] as const;
const VALID_ACTOR_TYPES = [
  "user",
  "system",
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

type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface AuditLogRecord {
  id: string;
  createdAt: Date | string;
  action: string;
  entity: string | null;
  entityId: string | null;
  userId: string | null;
  actorId: string;
  actorType: string;
  impersonatedBy: string | null;
  roleLevel: number | null;
  oldValue: JsonValue;
  newValue: JsonValue;
  metadata: JsonValue;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  traceId: string | null;
  reason: string | null;
  status: string | null;
  success: boolean | null;
  error: string | null;
  errorCode: string | null;
  details: string | null;
  severity: string | null;
  duration: number | null;
}

export interface AuditCreateInput {
  id: string;
  createdAt: Date;
  action: string;
  entity: string | null;
  entityId: string | null;
  userId: string | null;
  actorId: string;
  actorType: ActorType;
  impersonatedBy: string | null;
  roleLevel: number;
  oldValue: JsonValue;
  newValue: JsonValue;
  metadata: JsonValue;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  traceId: string;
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
  details?: string;
  metadata?: Record<string, unknown>;
  duration?: number;
  oldValue?: unknown;
  newValue?: unknown;
}

export interface AuditLogsPageResult {
  logs: AuditLogRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface AuditCollectionAdapter {
  create(data: AuditCreateInput): Promise<unknown>;
  count(field?: string): Promise<unknown>;
  find?(args?: Record<string, unknown>): Promise<unknown>;
  groupBy?(fields: string[]): {
    execute?: () => Promise<unknown>;
    then?: never;
  } & PromiseLike<unknown>;
}

interface PostgresClientAdapter {
  transaction<R>(
    fn: (tx: {
      orm?: { public?: { AuditLog?: AuditCollectionAdapter } };
      executeRaw?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
      sql?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
    }) => PromiseLike<R>
  ): Promise<R>;
  queryRaw?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
  sql?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
  orm: {
    public: {
      AuditLog: AuditCollectionAdapter;
    };
  };
}

// ─────────────────────────────────────────────
// ADAPTATEUR @prisma/orm-postgres
// ─────────────────────────────────────────────

function getPostgresClient(): PostgresClientAdapter {
  return db as unknown as PostgresClientAdapter;
}

function getAuditCollection(
  tx?: { orm?: { public?: { AuditLog?: AuditCollectionAdapter } } }
): AuditCollectionAdapter {
  return tx?.orm?.public?.AuditLog ?? getPostgresClient().orm.public.AuditLog;
}

async function runRawSql(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<unknown> {
  const client = getPostgresClient();
  if (typeof client.sql === "function") {
    return client.sql(strings, ...values);
  }
  if (typeof client.queryRaw === "function") {
    return client.queryRaw(strings, ...values);
  }
  throw new Error("Aucune méthode SQL brute disponible sur db (@prisma/orm-postgres)");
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
  if (error instanceof Error) return error.message.slice(0, 2000);
  if (typeof error === "string") return error.slice(0, 2000);
  try {
    return JSON.stringify(error).slice(0, 2000);
  } catch {
    return "[UNSERIALIZABLE_ERROR]";
  }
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
    const msg = value.message.slice(0, MAX_STRING_LEN);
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
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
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
      const level = Number.isFinite(parsed) ? parsed : 7;
      return { id: clerkUser.id.trim(), level };
    }
  } catch (clerkError) {
    console.warn("[audit] Clerk indisponible, tentative fallback RBAC:", clerkError);
  }

  try {
    const rbacData = await getCurrentUserWithRole();
    if (rbacData?.user?.id) {
      assertValidUserId(rbacData.user.id);
      const level =
        typeof rbacData.user.level === "number" &&
        Number.isFinite(rbacData.user.level)
          ? rbacData.user.level
          : 0;
      return { id: rbacData.user.id.trim(), level };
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

    if (data.userId !== undefined) {
      assertValidUserId(data.userId);
    }
    if (data.actorType !== undefined) {
      assertValidActorType(data.actorType);
    }

    const severity = resolveSeverity(data.severity, data.success);
    const resolvedActor = await resolveCurrentActor();

    const explicitUserId = data.userId?.trim() ?? null;
    const effectiveUserId = resolvedActor?.id ?? explicitUserId;
    const effectiveRoleLevel =
      typeof data.roleLevel === "number" &&
      Number.isFinite(data.roleLevel) &&
      data.roleLevel > 0
        ? data.roleLevel
        : resolvedActor?.level ?? 0;

    const actorType: ActorType =
      data.actorType ?? (effectiveUserId ? "user" : "anonymous");

    const traceId =
      typeof data.traceId === "string" && data.traceId.trim().length > 0
        ? data.traceId.trim()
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
      actorId: data.actorId ?? effectiveUserId ?? "anonymous",
      actorType,
      impersonatedBy: data.impersonatedBy ?? null,
      roleLevel: effectiveRoleLevel,
      oldValue: sanitizePayload(data.oldValue, AUDIT_MAX_PAYLOAD_SIZE),
      newValue: sanitizePayload(data.newValue, AUDIT_MAX_PAYLOAD_SIZE),
      metadata: metadataPayload,
      ipAddress: data.ipAddress ?? null,
      userAgent: data.userAgent ?? null,
      sessionId: data.sessionId ?? null,
      traceId,
      reason: data.reason ?? null,
      status: data.success === false ? "FAILED" : "SUCCESS",
      success: data.success ?? true,
      error: normalizeErrorMessage(data.error),
      errorCode: data.errorCode ?? null,
      details: data.details ?? null,
      severity,
      duration:
        typeof data.duration === "number" && Number.isFinite(data.duration)
          ? data.duration
          : null,
    };

    await getAuditCollection().create(payload);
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

function matchesAuditFilter(
  row: AuditLogRecord,
  filter: AuditLogFilter
): boolean {
  if (filter.userId && row.userId !== filter.userId.trim()) return false;
  if (filter.action && row.action !== filter.action) return false;
  if (filter.entity && row.entity !== filter.entity) return false;
  if (filter.entityId && row.entityId !== filter.entityId) return false;
  if (filter.severity && row.severity !== filter.severity) return false;

  if (filter.startDate || filter.endDate) {
    const createdTime = new Date(row.createdAt).getTime();
    if (Number.isNaN(createdTime)) return false;
    if (filter.startDate && createdTime < filter.startDate.getTime()) return false;
    if (filter.endDate && createdTime > filter.endDate.getTime()) return false;
  }

  if (typeof filter.search === "string" && filter.search.trim().length > 0) {
    const needle = filter.search.trim().slice(0, 200).toLowerCase();
    const haystack = [
      row.action ?? "",
      row.entity ?? "",
      row.reason ?? "",
      row.details ?? "",
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(needle)) return false;
  }

  return true;
}

export async function getAuditLogs(
  query: AuditLogQuery = {}
): Promise<AuditLogsPageResult> {
  const page = clampInt(query.page, 1, 1, Number.MAX_SAFE_INTEGER);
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

    const collection = getAuditCollection();
    const rawResult =
      typeof collection.find === "function"
        ? await collection.find({ limit: AUDIT_MAX_LIMIT * 10 })
        : [];

    const allRows = Array.isArray(rawResult)
      ? (rawResult as AuditLogRecord[])
      : [];

    const filtered = allRows.filter((row) => matchesAuditFilter(row, filter));
    const dirFactor = safeOrderDir === "asc" ? 1 : -1;

    filtered.sort((a, b) => {
      if (safeOrderBy === "severity") {
        const rank: Record<string, number> = {
          INFO: 1,
          WARNING: 2,
          ERROR: 3,
          CRITICAL: 4,
        };
        const diff = (rank[a.severity ?? "INFO"] ?? 0) - (rank[b.severity ?? "INFO"] ?? 0);
        return diff * dirFactor;
      }
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return (timeA - timeB) * dirFactor;
    });

    const total = filtered.length;
    const offset = (page - 1) * limit;
    const logs = filtered.slice(offset, offset + limit);

    return {
      logs,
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

function formatSqlDay(rawDate: Date | string): string {
  if (rawDate instanceof Date) {
    return Number.isNaN(rawDate.getTime())
      ? "1970-01-01"
      : rawDate.toISOString().slice(0, 10);
  }
  if (typeof rawDate === "string") {
    return rawDate.slice(0, 10);
  }
  return "1970-01-01";
}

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

    const collection = getAuditCollection();
    const rawRows =
      typeof collection.find === "function"
        ? await collection.find()
        : [];
    const rows = Array.isArray(rawRows) ? (rawRows as AuditLogRecord[]) : [];

    const recent = rows.filter((row) => {
      const t = new Date(row.createdAt).getTime();
      return !Number.isNaN(t) && t >= startDate.getTime();
    });

    const byAction: Record<string, number> = {};
    const byEntity: Record<string, number> = {};
    const bySeverity: Record<string, number> = {};
    const dayMap = new Map<string, number>();

    for (const row of recent) {
      if (row.action) {
        byAction[row.action] = (byAction[row.action] ?? 0) + 1;
      }
      if (row.entity) {
        byEntity[row.entity] = (byEntity[row.entity] ?? 0) + 1;
      }
      const sev = row.severity ?? "INFO";
      bySeverity[sev] = (bySeverity[sev] ?? 0) + 1;

      const dayKey = formatSqlDay(row.createdAt);
      dayMap.set(dayKey, (dayMap.get(dayKey) ?? 0) + 1);
    }

    const byDay = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    return {
      total: recent.length,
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
// ARCHIVAGE & PURGE TRANSACTIONNELS
// ─────────────────────────────────────────────

function normalizeAffectedRows(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.floor(raw));
  }
  if (typeof raw === "bigint") return Number(raw);
  if (Array.isArray(raw)) return raw.length;
  if (raw && typeof raw === "object" && "count" in raw) {
    const c = (raw as { count: unknown }).count;
    if (typeof c === "bigint") return Number(c);
    if (typeof c === "number" && Number.isFinite(c)) {
      return Math.max(0, Math.floor(c));
    }
  }
  return 0;
}

export async function cleanupOldAuditLogs(
  retentionDays = AUDIT_RETENTION_DAYS
): Promise<{ archived: number; deleted: number }> {
  const safeRetention = clampInt(
    retentionDays,
    AUDIT_RETENTION_DAYS,
    1,
    MAX_RETENTION_DAYS
  );

  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - safeRetention);

  try {
    return await getPostgresClient().transaction(async (tx) => {
      const execRaw =
        typeof tx.executeRaw === "function"
          ? tx.executeRaw
          : typeof tx.sql === "function"
            ? tx.sql
            : runRawSql;

      const archivedRaw = await execRaw`
        INSERT INTO "AuditLogArchive"
        SELECT * FROM "AuditLog"
        WHERE "createdAt" < ${cutoff}
        ON CONFLICT ("id") DO NOTHING
      `;

      const deletedRaw = await execRaw`
        DELETE FROM "AuditLog"
        WHERE "createdAt" < ${cutoff}
      `;

      return {
        archived: normalizeAffectedRows(archivedRaw),
        deleted: normalizeAffectedRows(deletedRaw),
      };
    });
  } catch (error) {
    console.error("[audit] Erreur dans cleanupOldAuditLogs:", error);
    throw error;
  }
}
