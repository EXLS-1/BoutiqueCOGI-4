// lib/audit/types.ts
// ============================================
// TYPES DU SYSTÈME D'AUDIT
// ============================================

import type { Role, ROLE_LEVELS } from "@/lib/rbac/rbac";

// ───────────────────────────────────────────
// ACTIONS D'AUDIT
// ───────────────────────────────────────────
export const AUDIT_ACTIONS = {
  // Authentification
  AUTH_LOGIN: "AUTH_LOGIN",
  AUTH_LOGOUT: "AUTH_LOGOUT",
  AUTH_FAILED: "AUTH_FAILED",
  AUTH_PASSWORD_RESET: "AUTH_PASSWORD_RESET",
  AUTH_2FA_ENABLED: "AUTH_2FA_ENABLED",
  AUTH_2FA_DISABLED: "AUTH_2FA_DISABLED",
  
  // Utilisateurs
  USER_CREATED: "USER_CREATED",
  USER_UPDATED: "USER_UPDATED",
  USER_DELETED: "USER_DELETED",
  USER_BLOCKED: "USER_BLOCKED",
  USER_UNBLOCKED: "USER_UNBLOCKED",
  USER_ROLE_CHANGED: "USER_ROLE_CHANGED",
  
  // Produits
  PRODUCT_CREATED: "PRODUCT_CREATED",
  PRODUCT_UPDATED: "PRODUCT_UPDATED",
  PRODUCT_DELETED: "PRODUCT_DELETED",
  PRODUCT_PUBLISHED: "PRODUCT_PUBLISHED",
  PRODUCT_ARCHIVED: "PRODUCT_ARCHIVED",
  PRODUCT_STATUS_CHANGED: "PRODUCT_STATUS_CHANGED",
  
  // Commandes
  ORDER_CREATED: "ORDER_CREATED",
  ORDER_UPDATED: "ORDER_UPDATED",
  ORDER_CANCELLED: "ORDER_CANCELLED",
  ORDER_STATUS_CHANGED: "ORDER_STATUS_CHANGED",
  ORDER_REFUNDED: "ORDER_REFUNDED",
  
  // Paiements
  PAYMENT_INITIATED: "PAYMENT_INITIATED",
  PAYMENT_COMPLETED: "PAYMENT_COMPLETED",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  PAYMENT_REFUNDED: "PAYMENT_REFUNDED",
  PAYMENT_WEBHOOK_RECEIVED: "PAYMENT_WEBHOOK_RECEIVED",
  
  // Stock
  STOCK_UPDATED: "STOCK_UPDATED",
  STOCK_RESERVED: "STOCK_RESERVED",
  STOCK_RELEASED: "STOCK_RELEASED",
  STOCK_ADJUSTED: "STOCK_ADJUSTED",
  
  // Audit
  AUDIT_APPROVAL_REQUESTED: "AUDIT_APPROVAL_REQUESTED",
  AUDIT_APPROVAL_GRANTED: "AUDIT_APPROVAL_GRANTED",
  AUDIT_APPROVAL_REJECTED: "AUDIT_APPROVAL_REJECTED",
  AUDIT_APPROVAL_REVOKED: "AUDIT_APPROVAL_REVOKED",
  
  // Système
  SYSTEM_CONFIG_UPDATED: "SYSTEM_CONFIG_UPDATED",
  PERMISSION_CHANGED: "PERMISSION_CHANGED",
  ROLE_CREATED: "ROLE_CREATED",
  ROLE_UPDATED: "ROLE_UPDATED",
} as const;

export type AuditAction = typeof AUDIT_ACTIONS[keyof typeof AUDIT_ACTIONS];

// ───────────────────────────────────────────
// ENTITÉS
// ───────────────────────────────────────────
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

export type AuditEntity = typeof AUDIT_ENTITIES[keyof typeof AUDIT_ENTITIES];

// ───────────────────────────────────────────
// NIVEAUX DE SÉVÉRITÉ
// ───────────────────────────────────────────
export const AUDIT_SEVERITY = {
  INFO: "INFO",
  LOW: "LOW",
  WARNING: "WARNING",
  ERROR: "ERROR",
  CRITICAL: "CRITICAL",
} as const;

export type AuditSeverity = typeof AUDIT_SEVERITY[keyof typeof AUDIT_SEVERITY];

// Severity type used by the security audit module
// Has 5 levels that map to PostgreSQL role_level enum:
// CRITICAL > HIGH > MEDIUM > LOW > INFO
export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

// Value-level severity constants for runtime use
export const SeverityValues = {
  CRITICAL: "CRITICAL" as const,
  HIGH: "HIGH" as const,
  MEDIUM: "MEDIUM" as const,
  LOW: "LOW" as const,
  INFO: "INFO" as const,
} as const;

// ───────────────────────────────────────────
// INTERFACES
// ───────────────────────────────────────────
export interface AuditLogData {
  userId?: string;
  actorId?: string;
  actorType?: "user" | "system" | "service_account" | "admin" | "anonymous";
  impersonatedBy?: string;
  role?: Role;
  action: AuditAction | string;
  entity?: AuditEntity | string;
  entityId?: string;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown>;
  severity?: AuditSeverity;
  success?: boolean;
  error?: string;
  errorCode?: string;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  traceId?: string;
  duration?: number;
  details?: string;
}


// ───────────────────────────────────────────
// INTERFACES
// ───────────────────────────────────────────
export interface AuditLogData {
  userId?: string;
  actorId?: string;
  actorType?: "user" | "system" | "service_account" | "admin" | "anonymous";
  impersonatedBy?: string;
  role?: Role;
  action: AuditAction | string;
  entity?: AuditEntity | string;
  entityId?: string;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, unknown>;
  severity?: AuditSeverity;
  success?: boolean;
  error?: string;
  errorCode?: string;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  traceId?: string;
  duration?: number;
  details?: string;
}

export interface AuditLogEntry {
  severity: Severity;
  actorLevel: keyof typeof ROLE_LEVELS | "GUEST";
  hash: string;
  previousHash: string;
  correlationId: string;
  requestPath: string;
  requestMethod: string;
  id: string;
  timestamp: Date;
  eventType: string;
  targetType?: string | null;
  targetId?: string | null;
  actorId: string;
  actorEmail?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface AuditLogFilter {
  userId?: string;
  actorId?: string;
  actorType?: string;
  actorName?: string;
  actorEmail?: string;
  action?: AuditAction | string;
  entity?: AuditEntity | string;
  entityId?: string;
  ipAddress?: string;
  traceId?: string;
  correlationId?: string;
  severity?: AuditSeverity;
  status?: "SUCCESS" | "FAILED" | "PENDING";
  success?: boolean;
  startDate?: Date;
  endDate?: Date;
  search?: string;
}

/** Données publiques de présentation d'une ligne du journal d'audit. */
export type AuditJsonValue =
  | null
  | boolean
  | number
  | string
  | AuditJsonValue[]
  | { [key: string]: AuditJsonValue };

export interface AuditLogRecord {
  id: string;
  createdAt: Date | string;
  action: string;
  entity: string | null;
  entityId: string | null;
  userId: string | null;
  actorId: string | null;
  actorType: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  impersonatedBy: string | null;
  roleLevel: number | null;
  oldValue: AuditJsonValue;
  newValue: AuditJsonValue;
  metadata: AuditJsonValue;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  traceId: string | null;
  correlationId?: string | null;
  requestPath?: string | null;
  requestMethod?: string | null;
  browser?: string | null;
  os?: string | null;
  device?: string | null;
  reason: string | null;
  status: string | null;
  success: boolean | null;
  error: string | null;
  errorCode: string | null;
  details: string | null;
  severity: string | null;
  duration: number | null;
}

export interface AuditLogsPageResult {
  logs: AuditLogRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuditLogQuery {
  filter?: AuditLogFilter;
  page?: number;
  limit?: number;
  orderBy?: "createdAt" | "severity";
  orderDirection?: "asc" | "desc";
}

export interface AuditLogStats {
  total: number;
  byAction: Record<string, number>;
  byEntity: Record<string, number>;
  bySeverity: Record<string, number>;
  byDay: Array<{ date: string; count: number }>;
}
