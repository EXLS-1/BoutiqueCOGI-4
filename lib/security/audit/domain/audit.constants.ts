// ============================================
// AUDIT DOMAIN CONSTANTS (purs — aucun accès DB / server-only)
// ============================================

export const AUDIT_STREAM_ID = "audit-global";

export const HASH_ALGORITHM = "sha256";
/** Séparateur de domaine cryptographique pour la canonicalisation des empreintes. */
export const AUDIT_HASH_DOMAIN = "boutiquecogi:audit:sha256:v1";
export const AUDIT_HASH_VERSION = 1;

export const MAX_REDACTION_DEPTH = 10;
export const REDACTED_VALUE = "[REDACTED]";

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 500;

export const OUTBOX_MAX_ATTEMPTS = 8;
export const OUTBOX_INITIAL_BACKOFF_MS = 5000;
export const OUTBOX_MAX_BACKOFF_MS = 3600000; // 1 heure
export const OUTBOX_DEFAULT_LOCK_SECONDS = 60;
export const OUTBOX_DEFAULT_BATCH_SIZE = 50;
export const OUTBOX_MAX_BATCH_SIZE = 200;
export const OUTBOX_PROCESSED_RETENTION_HOURS = 72;
export const OUTBOX_MAX_PAYLOAD_BYTES = 64 * 1024;

export const APPROVAL_TOKEN_TTL_MINUTES = 60;
export const APPROVAL_REQUEST_TTL_MINUTES = 1440; // 24 heures

export const INTEGRITY_BATCH_SIZE = 1000;

export const AUDIT_MIN_RETENTION_DAYS = 7;
export const AUDIT_MAX_RETENTION_DAYS = 3650;
export const AUDIT_DEFAULT_RETENTION_DAYS = 365;

export const AUDIT_SEVERITIES = ["INFO", "LOW", "WARNING", "ERROR", "CRITICAL"] as const;

export const AUDIT_STATUSES = ["SUCCESS", "FAILED", "PENDING"] as const;

export const AUDIT_ACTOR_TYPES = [
  "user",
  "admin",
  "system",
  "webhook",
  "api",
  "service_account",
  "anonymous",
] as const;

export const APPROVAL_STATUSES = [
  "REQUESTED",
  "PENDING",
  "APPROVED",
  "EXECUTING",
  "COMPLETED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
] as const;

export type AuditApprovalStatusCode = (typeof APPROVAL_STATUSES)[number];

export const SEVERITY_ORDER: Record<string, number> = {
  INFO: 0,
  LOW: 1,
  WARNING: 2,
  ERROR: 3,
  CRITICAL: 4,
};

/** Niveaux hiérarchiques : 1 = plus haut privilège (SUPER_ADMIN), 8 = GUEST. */
export const ROLE_LEVELS: Record<string, number> = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  MANAGER: 3,
  SUPERVISOR: 4,
  TEAM_LEADER: 5,
  AGENT: 6,
  USER: 7,
  GUEST: 8,
};

/** Rôles de la plateforme (alignés sur native_enum Role du contrat). */
export const AUDIT_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "SUPERVISOR",
  "TEAM_LEADER",
  "AGENT",
  "USER",
  "GUEST",
] as const;
