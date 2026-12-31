// lib/security/audit/domain/audit.events.ts

// ============================================
// AUDIT EVENT TYPES - CENTRALIZED CATALOG
// ============================================

// This file defines all supported audit events and their metadata.
// These should be synchronized with the AuditEventType table in the database.

export interface AuditEventDefinition {
  event: string;
  label: string;
  description?: string;
  severity: "INFO" | "LOW" | "WARNING" | "ERROR" | "CRITICAL";
  whoCanView: string[];
  whoCanDelete: string[];
  requiredPermissionView: string;
  requiredPermissionDelete: string;
  minRoleLevelView: number;
  minRoleLevelDelete: number;
  retentionDays: number;
  isImmutable: boolean;
  domain: string;
}

export const AUDIT_EVENT_CATALOG: Record<string, AuditEventDefinition> = {
  // Authentication
  USER_LOGIN: {
    event: "USER_LOGIN",
    label: "Connexion utilisateur",
    description: "Utilisateur connecte avec succes",
    severity: "INFO",
    whoCanView: ["SUPER_ADMIN", "ADMIN"],
    whoCanDelete: ["SUPER_ADMIN"],
    requiredPermissionView: "audit:view",
    requiredPermissionDelete: "audit:delete",
    minRoleLevelView: 2,
    minRoleLevelDelete: 1,
    retentionDays: 180,
    isImmutable: true,
    domain: "AUTHENTICATION",
  },
  USER_LOGIN_FAILED: {
    event: "USER_LOGIN_FAILED",
    label: "Echec de connexion",
    description: "Tentative de connexion echeue",
    severity: "WARNING",
    whoCanView: ["SUPER_ADMIN", "ADMIN"],
    whoCanDelete: ["SUPER_ADMIN"],
    requiredPermissionView: "audit:view",
    requiredPermissionDelete: "audit:delete",
    minRoleLevelView: 2,
    minRoleLevelDelete: 1,
    retentionDays: 365,
    isImmutable: true,
    domain: "AUTHENTICATION",
  },
  USER_LOGOUT: {
    event: "USER_LOGOUT",
    label: "Deconnexion utilisateur",
    description: "Utilisateur deconnecte",
    severity: "INFO",
    whoCanView: ["SUPER_ADMIN", "ADMIN", "USER"],
    whoCanDelete: ["SUPER_ADMIN"],
    requiredPermissionView: "audit:view",
    requiredPermissionDelete: "audit:delete",
    minRoleLevelView: 7,
    minRoleLevelDelete: 1,
    retentionDays: 90,
    isImmutable: true,
    domain: "AUTHENTICATION",
  },
  USER_REGISTERED: {
    event: "USER_REGISTERED",
    label: "Inscription utilisateur",
    description: "Nouvel utilisateur inscrit",
    severity: "INFO",
    whoCanView: ["SUPER_ADMIN", "ADMIN"],
    whoCanDelete: ["SUPER_ADMIN"],
    requiredPermissionView: "audit:view",
    requiredPermissionDelete: "audit:delete",
    minRoleLevelView: 2,
    minRoleLevelDelete: 1,
    retentionDays: 730,
    isImmutable: true,
    domain: "USER_MANAGEMENT",
  },
  USER_PASSWORD_CHANGED: {
    event: "USER_PASSWORD_CHANGED",
    label: "Changement de mot de passe",
    description: "Mot de passe utilisateur modifie",
    severity: "INFO",
    whoCanView: ["SUPER_ADMIN", "ADMIN"],
    whoCanDelete: ["SUPER_ADMIN"],
    requiredPermissionView: "audit:view",
    requiredPermissionDelete: "audit:delete",
    minRoleLevelView: 2,
    minRoleLevelDelete: 1,
    retentionDays: 730,
    isImmutable: true,
    domain: "USER_MANAGEMENT",
  },
};