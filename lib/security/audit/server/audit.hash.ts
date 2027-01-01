import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { AUDIT_HASH_DOMAIN } from "../../../audit/audit.constants";

/** Canonicalisation JSON déterministe : clés triées, BigInt -> string, undefined -> null. */
export function canonicalizeJson(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => canonicalizeJson(item));
  if (typeof value === "object") {
    const input = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(input).sort()) {
      const v = input[key];
      if (typeof v === "function" || typeof v === "symbol") continue;
      out[key] = canonicalizeJson(v);
    }
    return out;
  }
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  return value;
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(canonicalizeJson(value));
}

/**
 * Champs canoniques d'un AuditLog couverts par l'empreinte cryptographique.
 * Inclut sequence, streamId et previousHash pour détecter toute réorganisation ou insertion.
 */
export interface CanonicalAuditHashInput {
  id: string;
  createdAt: Date | string;
  action: string;
  entity: string | null;
  entityId: string | null;
  userId: string | null;
  actorId: string | null;
  actorType: string | null;
  actorName: string | null;
  actorEmail: string | null;
  impersonatedBy: string | null;
  roleLevel: number;
  oldValue: unknown;
  newValue: unknown;
  metadata: unknown;
  payload: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  traceId: string | null;
  correlationId: string | null;
  requestPath: string | null;
  requestMethod: string | null;
  browser: string | null;
  os: string | null;
  device: string | null;
  severity: string;
  status: string | null;
  success: boolean | null;
  error: string | null;
  errorCode: string | null;
  reason: string | null;
  details: string | null;
  duration: number | null;
  streamId: string;
  sequence: bigint | string | number;
  previousHash: string | null;
}

export function computeAuditHash(entry: CanonicalAuditHashInput): string {
  const createdAt =
    entry.createdAt instanceof Date ? entry.createdAt.toISOString() : new Date(entry.createdAt).toISOString();
  const payload = {
    domain: AUDIT_HASH_DOMAIN,
    id: entry.id,
    createdAt,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    userId: entry.userId,
    actorId: entry.actorId,
    actorType: entry.actorType,
    actorName: entry.actorName,
    actorEmail: entry.actorEmail,
    impersonatedBy: entry.impersonatedBy,
    roleLevel: entry.roleLevel,
    oldValue: entry.oldValue,
    newValue: entry.newValue,
    metadata: entry.metadata,
    payload: entry.payload,
    ipAddress: entry.ipAddress,
    userAgent: entry.userAgent,
    sessionId: entry.sessionId,
    traceId: entry.traceId,
    correlationId: entry.correlationId,
    requestPath: entry.requestPath,
    requestMethod: entry.requestMethod,
    browser: entry.browser,
    os: entry.os,
    device: entry.device,
    severity: entry.severity,
    status: entry.status,
    success: entry.success,
    error: entry.error,
    errorCode: entry.errorCode,
    reason: entry.reason,
    details: entry.details,
    duration: entry.duration,
    streamId: entry.streamId,
    sequence: entry.sequence.toString(),
    previousHash: entry.previousHash,
  };
  return createHash("sha256").update(stableStringify(payload), "utf8").digest("hex");
}

/** Empreinte agrégée d'un segment de chaîne (scellement d'archive). */
export function computeSegmentHash(hashes: string[]): string {
  return createHash("sha256").update(hashes.join(":"), "utf8").digest("hex");
}

/** Scellement HMAC-SHA256 externe de la tête de chaîne (clé serveur indépendante de la base). */
export function computeChainSeal(streamId: string, sequence: bigint | string, lastHash: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${streamId}:${sequence.toString()}:${lastHash}`, "utf8")
    .digest("hex");
}

export function verifyChainSeal(expectedHex: string, candidateHex: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(expectedHex) || !/^[0-9a-f]{64}$/i.test(candidateHex)) return false;
  const a = Buffer.from(expectedHex, "hex");
  const b = Buffer.from(candidateHex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}
