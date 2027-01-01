// lib/security/audit/domain/audit.types.ts

// ============================================
// AUDIT DOMAIN TYPES (purs — partageables client/serveur)
// ============================================
// Fichier unique de référence pour tout le domaine d'audit.
// Aucune dépendance serveur / DB — importable côté client & serveur.
// ============================================

import { ROLES } from "@/lib/rbac/rbac";
import type { Role } from "@/lib/rbac/rbac";

// ============================================
// 🎯 SÉVÉRITÉS & STATUTS
// ============================================

/**
 * Niveaux de sévérité d'un événement d'audit.
 * @remarks Ordre croissant de gravité.
 */
export const AUDIT_SEVERITY = {
  INFO: "INFO",
  LOW: "LOW",
  WARNING: "WARNING",
  ERROR: "ERROR",
  CRITICAL: "CRITICAL",
} as const;

export type AuditSeverity = (typeof AUDIT_SEVERITY)[keyof typeof AUDIT_SEVERITY];

/**
 * Statuts d'exécution d'un événement d'audit.
 */
export const AUDIT_STATUS = {
  SUCCESS: "SUCCESS",
  FAILED: "FAILED",
  PENDING: "PENDING",
} as const;

export type AuditStatus = (typeof AUDIT_STATUS)[keyof typeof AUDIT_STATUS];

/**
 * Statuts d'intégrité d'un flux d'audit.
 */
export const INTEGRITY_STATUS = {
  VALID: "VALID",
  INVALID: "INVALID",
  UNKNOWN: "UNKNOWN",
  UNCHECKED: "UNCHECKED",
} as const;

export type IntegrityStatus = (typeof INTEGRITY_STATUS)[keyof typeof INTEGRITY_STATUS];

// ============================================
// 👥 ACTEURS & RÔLES
// ============================================

/**
 * Types d'acteurs pouvant déclencher un événement d'audit.
 * @remarks Forme normalisée en base (minuscules).
 */
export const AUDIT_ACTOR_TYPE = {
  USER: "user",
  ADMIN: "admin",
  SYSTEM: "system",
  WEBHOOK: "webhook",
  API: "api",
  SERVICE_ACCOUNT: "service_account",
  ANONYMOUS: "anonymous",
} as const;

export type AuditActorType =
  (typeof AUDIT_ACTOR_TYPE)[keyof typeof AUDIT_ACTOR_TYPE];

/**
 * Rôles utilisables dans le domaine d'audit.
 * @remarks Reprend les rôles canoniques définis dans `lib/rbac/rbac`.
 */
export const AUDIT_ROLES = ROLES;

export type AuditRole = Role;

// ============================================
// 🏷️ DOMAINES & ENTITÉS
// ============================================

/**
 * Domaines métier couverts par l'audit.
 */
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

/**
 * Entités métier auditées.
 */
export const AUDIT_ENTITIES = {
  USER: "USER",
  PRODUCT: "PRODUCT",
  ORDER: "ORDER",
  PAYMENT: "PAYMENT",
  STOCK: "STOCK",
  CATEGORY: "CATEGORY",
  COUPON: "COUPON",
  REVIEW: "REVIEW",
  ROLE: "ROLE",
  PERMISSION: "PERMISSION",
  AUDIT_APPROVAL: "AUDIT_APPROVAL",
  SYSTEM: "SYSTEM",
} as const;

export type AuditEntity =
  (typeof AUDIT_ENTITIES)[keyof typeof AUDIT_ENTITIES] | (string & {});

// ============================================
// ⚡ ACTIONS D'AUDIT
// ============================================

/**
 * Actions métier auditées — catalogue exhaustif.
 * @remarks Toute nouvelle action doit être ajoutée ici pour garantir la traçabilité.
 */
export const AUDIT_ACTIONS = {
  // ── Authentification ──
  AUTH_LOGIN: "AUTH_LOGIN",
  AUTH_LOGOUT: "AUTH_LOGOUT",
  AUTH_FAILED: "AUTH_FAILED",
  AUTH_PASSWORD_RESET: "AUTH_PASSWORD_RESET",
  AUTH_2FA_ENABLED: "AUTH_2FA_ENABLED",
  AUTH_2FA_DISABLED: "AUTH_2FA_DISABLED",

  // ── Utilisateurs ──
  USER_CREATED: "USER_CREATED",
  USER_UPDATED: "USER_UPDATED",
  USER_DELETED: "USER_DELETED",
  USER_BLOCKED: "USER_BLOCKED",
  USER_UNBLOCKED: "USER_UNBLOCKED",
  USER_ROLE_CHANGED: "USER_ROLE_CHANGED",

  // ── Produits ──
  PRODUCT_CREATED: "PRODUCT_CREATED",
  PRODUCT_UPDATED: "PRODUCT_UPDATED",
  PRODUCT_DELETED: "PRODUCT_DELETED",
  PRODUCT_PUBLISHED: "PRODUCT_PUBLISHED",
  PRODUCT_ARCHIVED: "PRODUCT_ARCHIVED",
  PRODUCT_STATUS_CHANGED: "PRODUCT_STATUS_CHANGED",

  // ── Commandes ──
  ORDER_CREATED: "ORDER_CREATED",
  ORDER_UPDATED: "ORDER_UPDATED",
  ORDER_CANCELLED: "ORDER_CANCELLED",
  ORDER_STATUS_CHANGED: "ORDER_STATUS_CHANGED",
  ORDER_REFUNDED: "ORDER_REFUNDED",

  // ── Paiements ──
  PAYMENT_INITIATED: "PAYMENT_INITIATED",
  PAYMENT_COMPLETED: "PAYMENT_COMPLETED",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  PAYMENT_REFUNDED: "PAYMENT_REFUNDED",
  PAYMENT_WEBHOOK_RECEIVED: "PAYMENT_WEBHOOK_RECEIVED",

  // ── Stock ──
  STOCK_UPDATED: "STOCK_UPDATED",
  STOCK_RESERVED: "STOCK_RESERVED",
  STOCK_RELEASED: "STOCK_RELEASED",
  STOCK_ADJUSTED: "STOCK_ADJUSTED",

  // ── Audit / Approbations ──
  AUDIT_APPROVAL_REQUESTED: "AUDIT_APPROVAL_REQUESTED",
  AUDIT_APPROVAL_GRANTED: "AUDIT_APPROVAL_GRANTED",
  AUDIT_APPROVAL_REJECTED: "AUDIT_APPROVAL_REJECTED",
  AUDIT_APPROVAL_REVOKED: "AUDIT_APPROVAL_REVOKED",

  // ── Système ──
  SYSTEM_CONFIG_UPDATED: "SYSTEM_CONFIG_UPDATED",
  PERMISSION_CHANGED: "PERMISSION_CHANGED",
  ROLE_CREATED: "ROLE_CREATED",
  ROLE_UPDATED: "ROLE_UPDATED",
} as const;

export type AuditAction =
  (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS] | (string & {});

// ============================================
// 🛡️ SÉCURITÉ & SANITIZATION
// ============================================

/**
 * Champs sensibles à rédiger automatiquement dans les payloads d'audit.
 * @remarks Fusion unifiée — remplace `REDACTED_FIELDS` et `AUDIT_SANITIZE_FIELDS`.
 */
export const REDACTED_FIELDS = [
  "password",
  "passwd",
  "passwordHash",
  "passwordhash",
  "token",
  "accessToken",
  "accesstoken",
  "refreshToken",
  "refreshtoken",
  "idToken",
  "authorization",
  "cookie",
  "set-cookie",
  "secret",
  "apiKey",
  "api_key",
  "secretKey",
  "secretkey",
  "privateKey",
  "privatekey",
  "backupCode",
  "verificationCode",
  "otp",
  "mfa",
  "totp",
  "creditCard",
  "creditcard",
  "cardNumber",
  "cardnumber",
  "cvv",
  "cvc",
  "ssn",
  "pin",
  "sessionId",
  "sessionid",
  "sessionToken",
  "sessiontoken",
  "bankAccount",
  "bankaccount",
  "iban",
] as const;

export type RedactedField = (typeof REDACTED_FIELDS)[number];

// ============================================
// 📥 INPUTS (création d'événements)
// ============================================

/**
 * Entrée de création d'un événement d'audit.
 *
 * @remarks
 * - `actorId` : identifiant du principal auteur (UUID user, ou `system:*`, `webhook:*`).
 * - `userId`  : compte utilisateur cible/concerné (par défaut = `actorId`).
 * - `status`  : dérivé de `success` par le moteur (évite toute contradiction).
 * - `metadata`: contexte borné (domaine, tags, corrélation métier).
 * - `payload` : données structurées propres à l'événement.
 */
export interface CreateAuditEventInput {
  id?: string;
  action: AuditAction | string;
  entity?: AuditEntity | string | null;
  entityId?: string | null;
  userId?: string | null;
  actorId?: string | null;
  actorType?: AuditActorType | string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  impersonatedBy?: string | null;
  role?: Role;
  roleLevel?: number;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown> | unknown;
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
  domain?: AuditDomain | string;
  createdAt?: Date | string;
}

// ============================================
// 🔎 FILTRES & REQUÊTES
// ============================================

/**
 * Filtres applicables aux requêtes d'audit.
 */
export interface AuditQueryFilters {
  userId?: string;
  actorId?: string;
  actorType?: AuditActorType | string;
  actorName?: string;
  actorEmail?: string;
  action?: AuditAction | string;
  entity?: AuditEntity | string;
  entityId?: string;
  ipAddress?: string;
  traceId?: string;
  correlationId?: string;
  severity?: AuditSeverity;
  status?: AuditStatus;
  success?: boolean;
  domain?: AuditDomain | string;
  startDate?: Date | string;
  endDate?: Date | string;
  search?: string;
  page?: number;
  pageSize?: number;
  limit?: number;
  sortBy?: string;
  orderBy?: "createdAt" | "severity";
  sortOrder?: "asc" | "desc";
  orderDirection?: "asc" | "desc";
}

/**
 * Requête structurée pour l'interrogation du journal d'audit.
 */
export interface AuditLogQuery {
  filter?: AuditQueryFilters;
  page?: number;
  limit?: number;
  orderBy?: "createdAt" | "severity";
  orderDirection?: "asc" | "desc";
}

// ============================================
// 📤 DTOs DE SORTIE (présentation)
// ============================================

/**
 * Type JSON sécurisé pour les valeurs d'audit (oldValue / newValue / metadata).
 */
export type AuditJsonValue =
  | null
  | boolean
  | number
  | string
  | AuditJsonValue[]
  | { [key: string]: AuditJsonValue };

/**
 * Ligne du journal d'audit telle qu'exposée aux consommateurs (DTO).
 */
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
  oldValue: AuditJsonValue;
  newValue: AuditJsonValue;
  metadata: AuditJsonValue;
  payload?: AuditJsonValue;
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

/**
 * Entrée brute du journal d'audit (couche domaine).
 */
export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  eventType: string;
  severity: AuditSeverity;
  actorId: string;
  actorLevel: keyof typeof import("@/lib/audit/audit.constants").ROLE_LEVELS | "GUEST";
  actorEmail?: string | null;
  hash: string;
  previousHash: string;
  correlationId: string;
  requestPath: string;
  requestMethod: string;
  targetType?: string | null;
  targetId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionId?: string | null;
  metadata?: Record<string, unknown> | null;
}

// ============================================
// 📖 PAGINATION
// ============================================

/**
 * Page de résultats d'audit.
 */
export interface AuditPageDTO<T = AuditLogItemDTO> {
  logs: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ============================================
// 📊 STATISTIQUES
// ============================================

/**
 * Statistiques agrégées du journal d'audit.
 */
export interface AuditEventStats {
  total: number;
  bySeverity: Record<string, number>;
  byStatus: Record<string, number>;
  byAction: Record<string, number>;
  byEntity: Record<string, number>;
  byDomain: Record<string, number>;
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
  integrityStatus: IntegrityStatus;
  lastIntegrityCheckAt: string | null;
  topUsers: Array<{ userId: string; userName: string; count: number }>;
  byDay: Array<{
    date: string;
    count: number;
    failed: number;
    critical: number;
  }>;
  recentCritical: Array<{
    id: string;
    action: string;
    actorName: string | null;
    createdAt: string;
    severity: AuditSeverity;
  }>;
}

// ============================================
// 🔗 DIFF & INTÉGRITÉ
// ============================================

/**
 * Différence entre deux valeurs d'un champ audité.
 */
export interface AuditDiff {
  field: string;
  previousValue: unknown;
  newValue: unknown;
  changeType?: "added" | "removed" | "modified";
}

/**
 * Résultat d'une vérification d'intégrité du flux d'audit.
 */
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

// ============================================
// ✅ WORKFLOW D'APPROBATION
// ============================================

/**
 * Statuts possibles d'une demande d'approbation.
 */
export const APPROVAL_STATUS = {
  REQUESTED: "REQUESTED",
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  EXECUTING: "EXECUTING",
  COMPLETED: "COMPLETED",
  REJECTED: "REJECTED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
} as const;

export type AuditApprovalStatusCode =
  (typeof APPROVAL_STATUS)[keyof typeof APPROVAL_STATUS];

// ============================================
// 🧩 TYPES DÉFINITION D'ÉVÉNEMENTS
// ============================================

/**
 * Définition d'un type d'événement d'audit (configuration gouvernance).
 */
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

// ============================================
// 👤 CONTEXTES UTILISATEUR
// ============================================

/**
 * Contexte de visualisation d'un utilisateur sur le journal d'audit.
 */
export interface AuditViewerContext {
  id: string;
  email: string;
  name: string | null;
  role: string;
  level: number;
  permissions: Set<string>;
}

// ============================================
// 🏷️ LABELS (i18n / UI)
// ============================================

/** Libellés français des statuts d'approbation. */
export const APPROVAL_STATUS_LABELS: Record<AuditApprovalStatusCode, string> = {
  REQUESTED: "Demandé",
  PENDING: "En attente",
  APPROVED: "Approuvé",
  EXECUTING: "En exécution",
  COMPLETED: "Terminé",
  REJECTED: "Rejeté",
  EXPIRED: "Expiré",
  CANCELLED: "Annulé",
};

/** Libellés français des sévérités. */
export const SEVERITY_LABELS: Record<AuditSeverity, string> = {
  INFO: "Info",
  LOW: "Faible",
  WARNING: "Avertissement",
  ERROR: "Erreur",
  CRITICAL: "Critique",
};
