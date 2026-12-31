// ============================================
// AUDIT DOMAIN TYPES
// ============================================

export type AuditSeverity = "INFO" | "LOW" | "WARNING" | "ERROR" | "CRITICAL";

export type AuditStatus = "SUCCESS" | "FAILED" | "PENDING";

export type ActorType = "USER" | "SYSTEM" | "WEBHOOK" | "API" | "ADMIN" | "SUPER_ADMIN";

export interface CreateAuditEventInput {
  action: string;
  entity?: string;
  entityId?: string;
  userId?: string;
  actorId?: string;
  actorType?: ActorType;
  actorName?: string;
  actorEmail?: string;
  impersonatedBy?: string;
  roleLevel?: number;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: unknown;
  payload?: unknown;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  traceId?: string;
  correlationId?: string;
  requestPath?: string;
  requestMethod?: string;
  browser?: string;
  os?: string;
  device?: string;
  severity?: AuditSeverity;
  status?: AuditStatus;
  success?: boolean;
  error?: string;
  errorCode?: string;
  reason?: string;
  details?: string;
  duration?: number;
}

export interface AuditQueryFilters {
  userId?: string;
  actorId?: string;
  action?: string;
  entity?: string;
  entityId?: string;
  ipAddress?: string;
  traceId?: string;
  correlationId?: string;
  severity?: AuditSeverity;
  status?: AuditStatus;
  success?: boolean;
  actorType?: string;
  startDate?: Date;
  endDate?: Date;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface AuditEventStats {
  total: number;
  bySeverity: Record<string, number>;
  byStatus: Record<string, number>;
  successCount: number;
  failedCount: number;
  criticalCount: number;
  pendingApprovals: number;
  topUsers: Array<{ userId: string; userName: string; count: number }>;
  byDomain: Record<string, number>;
  recentCritical: Array<{
    id: string;
    action: string;
    actorName: string;
    createdAt: Date;
    severity: AuditSeverity;
  }>;
}

export interface AuditDiff {
  field: string;
  previousValue: unknown;
  newValue: unknown;
}

export interface IntegrityCheckResult {
  streamId: string;
  fromSequence: bigint;
  toSequence: bigint;
  eventsChecked: number;
  valid: boolean;
  firstInvalidEventId: string | null;
  details: unknown;
  checkedAt: Date;
}

export const AUDIT_DOMAINS = [
  "AUTHENTICATION",
  "AUTHORIZATION",
  "USER_MANAGEMENT",
  "ROLE_MANAGEMENT",
  "PRODUCT_MANAGEMENT",
  "ORDER_MANAGEMENT",
  "PAYMENT",
  "INVENTORY",
  "SETTINGS",
  "SYSTEM",
] as const;

export type AuditDomain = (typeof AUDIT_DOMAINS)[number];

export const REDACTED_FIELDS = [
  "password",
  "passwordHash",
  "token",
  "accessToken",
  "refreshToken",
  "secret",
  "apiKey",
  "secretKey",
  "privateKey",
  "creditCard",
  "cardNumber",
  "cvv",
  "ssn",
  "authorization",
  "cookie",
  "session",
] as const;

export type RedactedField = (typeof REDACTED_FIELDS)[number];
