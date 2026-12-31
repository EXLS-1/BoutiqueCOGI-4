// ============================================
// AUDIT DOMAIN TYPES (purs — partageables client/serveur)
// ============================================

export type AuditSeverity = "INFO" | "LOW" | "WARNING" | "ERROR" | "CRITICAL";

export type AuditStatus = "SUCCESS" | "FAILED" | "PENDING";

/** Forme normalisée en base (minuscules). */
export type ActorType =
  | "user"
  | "admin"
  | "system"
  | "webhook"
  | "api"
  | "service_account"
  | "anonymous";

/**
 * Entrée de création d'un événement d'audit.
 * - actorId : identifiant du principal auteur de l'action (UUID DB user, ou `system:*`, `webhook:*`).
 * - userId  : compte utilisateur cible/concerné (ex. utilisateur dont le rôle change).
 *             Par défaut, pour une action sur son propre compte, userId = actorId.
 * - status  : dérivé de `success` par le moteur (évite toute contradiction).
 * - metadata: contexte borné (domaine, tags, corrélation métier).
 * - payload : données structurées propres à l'événement.
 */
export interface CreateAuditEventInput {
  id?: string;
  action: string;
  entity?: string | null;
  entityId?: string | null;
  userId?: string | null;
  actorId?: string | null;
  actorType?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  impersonatedBy?: string | null;
  roleLevel?: number;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: unknown;
  payload?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionId?: string | null;
  traceId?: string | null;
  correlationId?: string | null;
  requestPath?: string | null;
  requestMethod?: string | null;
  browser?: string | null;
  os?: string | null;
  device?: string | null;
  severity?: AuditSeverity;
  status?: AuditStatus;
  success?: boolean;
  error?: unknown;
  errorCode?: string | null;
  reason?: string | null;
  details?: string | null;
  duration?: number | null;
  domain?: string;
  createdAt?: Date | string;
}

export interface AuditQueryFilters {
  userId?: string;
  actorId?: string;
  action?: string;
  entity?: string;
  entityId?: string;
  actorName?: string;
  actorEmail?: string;
  ipAddress?: string;
  traceId?: string;
  correlationId?: string;
  severity?: AuditSeverity;
  status?: AuditStatus;
  success?: boolean;
  actorType?: string;
  domain?: string;
  startDate?: Date | string;
  endDate?: Date | string;
  search?: string;
  page?: number;
  pageSize?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface AuditLogItemDTO {
  id: string;
  createdAt: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  userId: string | null;
  actorId: string | null;
  actorType: string | null;
  actorName: string | null;
  actorEmail: string | null;
  impersonatedBy: string | null;
  roleLevel: number | null;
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
  severity: AuditSeverity;
  status: string | null;
  success: boolean | null;
  error: string | null;
  errorCode: string | null;
  reason: string | null;
  details: string | null;
  duration: number | null;
  streamId: string;
  sequence: string | null;
  hash: string | null;
  previousHash: string | null;
}

export interface AuditPageDTO {
  logs: AuditLogItemDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AuditEventStats {
  total: number;
  bySeverity: Record<string, number>;
  byStatus: Record<string, number>;
  successCount: number;
  failedCount: number;
  criticalCount: number;
  pendingApprovals: number;
  openAlerts: number;
  openIncidents: number;
  failedActions: number;
  criticalEvents: number;
  privilegeChanges: number;
  suspiciousActivities: number;
  integrityStatus: "VALID" | "INVALID" | "UNKNOWN" | "UNCHECKED";
  lastIntegrityCheckAt: string | null;
  topUsers: Array<{ userId: string; userName: string; count: number }>;
  byDomain: Record<string, number>;
  byDay: Array<{ date: string; count: number; failed: number; critical: number }>;
  recentCritical: Array<{
    id: string;
    action: string;
    actorName: string | null;
    createdAt: string;
    severity: AuditSeverity;
  }>;
}

export interface AuditDiff {
  field: string;
  previousValue: unknown;
  newValue: unknown;
  changeType?: "added" | "removed" | "modified";
}

export interface IntegrityCheckResult {
  id?: string;
  streamId: string;
  fromSequence: bigint | string;
  toSequence: bigint | string;
  eventsChecked: number;
  valid: boolean;
  firstInvalidEventId: string | null;
  details: {
    brokenLinks: number;
    hashMismatches: number;
    sequenceGaps: Array<{ expected: string; actual: string }>;
    purgedSegmentsBridged: number;
    headSequence: string | null;
    headHash: string | null;
    checkedUpToHash?: string | null;
    errors?: string[];
  };
  checkedAt: string;
}

export interface AuditEventTypeDTO {
  id: string;
  event: string;
  label: string;
  description: string | null;
  severity: AuditSeverity;
  domain: string;
  enabled: boolean;
  whoCanView: string[];
  whoCanDelete: string[];
  requiredPermissionView: string;
  requiredPermissionDelete: string;
  minRoleLevelView: number;
  minRoleLevelDelete: number;
  retentionDays: number;
  isImmutable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditViewerContext {
  id: string;
  email: string;
  name: string | null;
  role: string;
  level: number;
  permissions: Set<string>;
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
  "AUDIT_GOVERNANCE",
  "SECURITY_MONITORING",
] as const;

export type AuditDomain = (typeof AUDIT_DOMAINS)[number] | (string & {});

export const REDACTED_FIELDS = [
  "password",
  "passwd",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "apikey",
  "api_key",
  "secretkey",
  "privatekey",
  "creditcard",
  "cardnumber",
  "cvv",
  "cvc",
  "ssn",
  "authorization",
  "cookie",
  "set-cookie",
  "sessionid",
  "sessiontoken",
  "pin",
  "otp",
  "mfa",
  "totp",
  "bankaccount",
  "iban",
] as const;

export type RedactedField = (typeof REDACTED_FIELDS)[number];

export const APPROVAL_STATUS_LABELS: Record<string, string> = {
  REQUESTED: "Demandé",
  PENDING: "En attente",
  APPROVED: "Approuvé",
  EXECUTING: "En exécution",
  COMPLETED: "Terminé",
  REJECTED: "Rejeté",
  EXPIRED: "Expiré",
  CANCELLED: "Annulé",
};

export const SEVERITY_LABELS: Record<string, string> = {
  INFO: "Info",
  LOW: "Faible",
  WARNING: "Avertissement",
  ERROR: "Erreur",
  CRITICAL: "Critique",
};
