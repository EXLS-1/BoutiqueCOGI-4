// ============================================
// AUDIT DOMAIN CONSTANTS
// ============================================

export const AUDIT_STREAM_ID = "audit_log";

export const HASH_ALGORITHM = "sha256";

export const MAX_REDACTION_DEPTH = 10;

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 500;

export const OUTBOX_MAX_ATTEMPTS = 10;
export const OUTBOX_INITIAL_BACKOFF_MS = 1000;
export const OUTBOX_MAX_BACKOFF_MS = 3600000; // 1 hour

export const APPROVAL_TOKEN_TTL_MINUTES = 60;
export const APPROVAL_REQUEST_TTL_MINUTES = 1440; // 24 hours

export const INTEGRITY_BATCH_SIZE = 1000;

export const SEVERITY_ORDER: Record<string, number> = {
  INFO: 0,
  LOW: 1,
  WARNING: 2,
  ERROR: 3,
  CRITICAL: 4,
};

export const ROLE_LEVELS: Record<string, number> = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  MANAGER: 3,
  SUPERVISOR: 4,
  TEAM_LEADER: 5,
  AGENT: 6,
  USER: 7,
};