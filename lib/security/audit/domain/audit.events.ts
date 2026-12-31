// ============================================
// AUDIT EVENT TYPES - CATALOGUE CENTRALISÉ
// ============================================

import type { AuditSeverity } from "./audit.types";

export interface AuditEventDefinition {
  event: string;
  label: string;
  description?: string;
  severity: AuditSeverity;
  domain: string;
  whoCanView: string[];
  whoCanDelete: string[];
  requiredPermissionView: string;
  requiredPermissionDelete: string;
  minRoleLevelView: number;
  minRoleLevelDelete: number;
  retentionDays: number;
  isImmutable: boolean;
  enabled?: boolean;
}

const ADMINS = ["SUPER_ADMIN", "ADMIN"];
const SUPER = ["SUPER_ADMIN"];
const ADMINS_MANAGER = ["SUPER_ADMIN", "ADMIN", "MANAGER"];
const ADMINS_SUPERVISOR = ["SUPER_ADMIN", "ADMIN", "SUPERVISOR"];
const ADMINS_TEAM = ["SUPER_ADMIN", "ADMIN", "MANAGER", "SUPERVISOR", "TEAM_LEADER"];

function def(
  event: string,
  label: string,
  severity: AuditSeverity,
  domain: string,
  retentionDays: number,
  options: Partial<Omit<AuditEventDefinition, "event" | "label" | "severity" | "domain" | "retentionDays">> = {},
): AuditEventDefinition {
  return {
    event,
    label,
    severity,
    domain,
    retentionDays,
    description: options.description ?? label,
    whoCanView: options.whoCanView ?? ADMINS,
    whoCanDelete: options.whoCanDelete ?? [],
    requiredPermissionView: options.requiredPermissionView ?? "system:audit_read",
    requiredPermissionDelete: options.requiredPermissionDelete ?? "system:audit_manage",
    minRoleLevelView: options.minRoleLevelView ?? 2,
    minRoleLevelDelete: options.minRoleLevelDelete ?? 1,
    isImmutable: options.isImmutable ?? true,
  };
}

export const AUDIT_EVENT_LIST: AuditEventDefinition[] = [
  // AUTHENTIFICATION
  def("USER_LOGIN", "Connexion utilisateur", "INFO", "AUTHENTICATION", 180, { whoCanView: [...ADMINS, "USER"], minRoleLevelView: 7 }),
  def("USER_LOGIN_FAILED", "Échec de connexion", "WARNING", "AUTHENTICATION", 365),
  def("USER_LOGOUT", "Déconnexion utilisateur", "INFO", "AUTHENTICATION", 90, { whoCanView: [...ADMINS, "USER"], minRoleLevelView: 7 }),
  def("USER_REGISTERED", "Inscription utilisateur", "INFO", "USER_MANAGEMENT", 730),
  def("USER_PASSWORD_CHANGED", "Changement de mot de passe", "WARNING", "AUTHENTICATION", 730),
  def("USER_PASSWORD_RESET", "Réinitialisation de mot de passe", "WARNING", "AUTHENTICATION", 730),
  def("USER_2FA_ENABLED", "Activation du 2FA", "INFO", "AUTHENTICATION", 730),
  def("USER_2FA_DISABLED", "Désactivation du 2FA", "WARNING", "AUTHENTICATION", 730),
  def("USER_SESSION_REVOKED", "Révocation de session", "WARNING", "AUTHENTICATION", 365),
  def("MFA_CHALLENGE_FAILED", "Échec de vérification MFA", "WARNING", "AUTHENTICATION", 365),

  // AUTORISATION
  def("ACCESS_DENIED", "Accès refusé (RBAC)", "WARNING", "AUTHORIZATION", 365),
  def("UNAUTHORIZED_ACCESS_ATTEMPT", "Tentative d'accès non autorisé", "ERROR", "AUTHORIZATION", 730),
  def("STEP_UP_PIN_FAILED", "Échec du PIN de sécurité", "WARNING", "AUTHORIZATION", 365),

  // GESTION UTILISATEURS
  def("USER_CREATED", "Création d'utilisateur", "INFO", "USER_MANAGEMENT", 730),
  def("USER_UPDATED", "Modification d'utilisateur", "INFO", "USER_MANAGEMENT", 730),
  def("USER_DELETED", "Suppression d'utilisateur", "CRITICAL", "USER_MANAGEMENT", 2555),
  def("USER_BLOCKED", "Compte utilisateur bloqué", "ERROR", "USER_MANAGEMENT", 730),
  def("USER_UNBLOCKED", "Compte utilisateur débloqué", "INFO", "USER_MANAGEMENT", 730),
  def("USER_DATA_EXPORTED", "Export des données personnelles", "WARNING", "USER_MANAGEMENT", 1095),

  // GESTION DES RÔLES & PERMISSIONS
  def("USER_ROLE_CHANGED", "Modification du rôle d'un utilisateur", "ERROR", "ROLE_MANAGEMENT", 730),
  def("SUPER_ADMIN_GRANTED", "Attribution du rôle SUPER_ADMIN", "CRITICAL", "ROLE_MANAGEMENT", 2555),
  def("ROLE_CREATED", "Création de rôle", "WARNING", "ROLE_MANAGEMENT", 1095),
  def("ROLE_UPDATED", "Modification de rôle", "WARNING", "ROLE_MANAGEMENT", 1095),
  def("ROLE_DELETED", "Suppression de rôle", "CRITICAL", "ROLE_MANAGEMENT", 2555),
  def("PERMISSION_CHANGED", "Modification d'une permission", "ERROR", "ROLE_MANAGEMENT", 1095),
  def("ROLE_PERMISSION_MODIFIED", "Modification des permissions d'un rôle", "CRITICAL", "ROLE_MANAGEMENT", 2555),
  def("PERMISSION_OVERRIDE_CREATED", "Dérogation de permission créée", "CRITICAL", "ROLE_MANAGEMENT", 2555),

  // PRODUITS & CATALOGUE
  def("PRODUCT_CREATED", "Création de produit", "INFO", "PRODUCT_MANAGEMENT", 365, { whoCanView: ADMINS_TEAM }),
  def("PRODUCT_UPDATED", "Modification de produit", "INFO", "PRODUCT_MANAGEMENT", 365, { whoCanView: ADMINS_TEAM }),
  def("PRODUCT_DELETED", "Suppression de produit", "ERROR", "PRODUCT_MANAGEMENT", 1095, { whoCanView: ADMINS_MANAGER }),
  def("PRODUCT_PUBLISHED", "Publication de produit", "INFO", "PRODUCT_MANAGEMENT", 365, { whoCanView: ADMINS_TEAM }),
  def("PRODUCT_ARCHIVED", "Archivage de produit", "INFO", "PRODUCT_MANAGEMENT", 365, { whoCanView: ADMINS_TEAM }),
  def("PRODUCT_STATUS_CHANGED", "Changement de statut produit", "INFO", "PRODUCT_MANAGEMENT", 365, { whoCanView: ADMINS_TEAM }),

  // COMMANDES
  def("ORDER_CREATED", "Commande créée", "INFO", "ORDER_MANAGEMENT", 1095, { whoCanView: ADMINS_TEAM }),
  def("ORDER_UPDATED", "Commande modifiée", "INFO", "ORDER_MANAGEMENT", 1095, { whoCanView: ADMINS_TEAM }),
  def("ORDER_CANCELLED", "Commande annulée", "WARNING", "ORDER_MANAGEMENT", 1095, { whoCanView: ADMINS_TEAM }),
  def("ORDER_STATUS_CHANGED", "Statut de commande modifié", "INFO", "ORDER_MANAGEMENT", 1095, { whoCanView: ADMINS_TEAM }),

  // PAIEMENTS & REMBOURSEMENTS
  def("PAYMENT_INITIATED", "Paiement initié", "INFO", "PAYMENT", 1095),
  def("PAYMENT_COMPLETED", "Paiement réussi", "INFO", "PAYMENT", 2555),
  def("PAYMENT_FAILED", "Échec de paiement", "ERROR", "PAYMENT", 730),
  def("PAYMENT_REFUNDED", "Remboursement effectué", "CRITICAL", "PAYMENT", 2555, { whoCanView: ADMINS_MANAGER }),
  def("REFUND_REQUESTED", "Remboursement demandé", "WARNING", "PAYMENT", 1095, { whoCanView: ADMINS_SUPERVISOR }),
  def("PAYMENT_WEBHOOK_RECEIVED", "Webhook de paiement reçu", "INFO", "PAYMENT", 730),
  def("PAYMENT_SETTINGS_CHANGED", "Paramètres de paiement modifiés", "CRITICAL", "PAYMENT", 2555),

  // STOCK & INVENTAIRE
  def("STOCK_UPDATED", "Stock mis à jour", "INFO", "INVENTORY", 365, { whoCanView: ADMINS_TEAM }),
  def("STOCK_ADJUSTED", "Ajustement de stock", "WARNING", "INVENTORY", 1095, { whoCanView: ADMINS_TEAM }),
  def("STOCK_RESERVED", "Stock réservé", "INFO", "INVENTORY", 180, { whoCanView: ADMINS_TEAM }),
  def("STOCK_RELEASED", "Réservation de stock libérée", "INFO", "INVENTORY", 180, { whoCanView: ADMINS_TEAM }),

  // PARAMÈTRES & SYSTÈME
  def("SYSTEM_CONFIG_UPDATED", "Configuration système modifiée", "ERROR", "SETTINGS", 2555),
  def("SECURITY_POLICY_UPDATED", "Politique de sécurité modifiée", "CRITICAL", "SETTINGS", 2555),
  def("RATE_LIMIT_TRIGGERED", "Limitation de débit déclenchée", "WARNING", "SECURITY_MONITORING", 180),
  def("CRON_JOB_EXECUTED", "Tâche planifiée exécutée", "INFO", "SYSTEM", 90, { whoCanView: SUPER }),

  // GOUVERNANCE D'AUDIT & SÉCURITÉ
  def("AUDIT_EXPORT_CREATED", "Export d'audit généré", "WARNING", "AUDIT_GOVERNANCE", 2555),
  def("AUDIT_LOG_VIEWED", "Consultation détaillée d'un audit", "LOW", "AUDIT_GOVERNANCE", 365),
  def("AUDIT_INTEGRITY_VERIFIED", "Vérification d'intégrité exécutée", "INFO", "AUDIT_GOVERNANCE", 2555),
  def("AUDIT_INTEGRITY_VIOLATION", "Violation d'intégrité détectée", "CRITICAL", "AUDIT_GOVERNANCE", 3650),
  def("AUDIT_CHAIN_SEALED", "Tête de chaîne scellée", "INFO", "AUDIT_GOVERNANCE", 2555),
  def("AUDIT_ARCHIVE_CREATED", "Lot d'archive scellé", "WARNING", "AUDIT_GOVERNANCE", 2555),
  def("AUDIT_RETENTION_PURGED", "Purge de rétention exécutée", "CRITICAL", "AUDIT_GOVERNANCE", 3650),
  def("AUDIT_EVENT_TYPE_UPDATED", "Règle de registre d'événement modifiée", "WARNING", "AUDIT_GOVERNANCE", 2555),
  def("AUDIT_OUTBOX_REPLAYED", "Rejeu de messages Outbox", "WARNING", "AUDIT_GOVERNANCE", 1095),

  def("AUDIT_APPROVAL_REQUESTED", "Demande d'approbation créée", "INFO", "AUDIT_GOVERNANCE", 1095),
  def("AUDIT_APPROVAL_DECIDED", "Décision d'approbation enregistrée", "INFO", "AUDIT_GOVERNANCE", 1095),
  def("AUDIT_APPROVAL_GRANTED", "Demande d'approbation approuvée", "WARNING", "AUDIT_GOVERNANCE", 1095),
  def("AUDIT_APPROVAL_REJECTED", "Demande d'approbation rejetée", "WARNING", "AUDIT_GOVERNANCE", 1095),
  def("AUDIT_APPROVAL_CANCELLED", "Demande d'approbation annulée", "INFO", "AUDIT_GOVERNANCE", 1095),
  def("AUDIT_APPROVAL_EXPIRED", "Demande d'approbation expirée", "INFO", "AUDIT_GOVERNANCE", 1095),
  def("AUDIT_APPROVAL_EXECUTED", "Opération approuvée exécutée", "WARNING", "AUDIT_GOVERNANCE", 2555),
  def("AUDIT_APPROVAL_TOKEN_REFRESHED", "Nouveau token d'approbation émis", "INFO", "AUDIT_GOVERNANCE", 1095),
  def("AUDIT_APPROVAL_POLICY_CHANGED", "Politique d'approbation modifiée", "CRITICAL", "AUDIT_GOVERNANCE", 2555),

  def("SECURITY_ALERT_OPENED", "Alerte de sécurité déclenchée", "WARNING", "SECURITY_MONITORING", 1095),
  def("SECURITY_ALERT_STATUS_CHANGED", "Statut d'alerte de sécurité modifié", "INFO", "SECURITY_MONITORING", 730),
  def("SECURITY_RULE_CHANGED", "Règle de détection modifiée", "WARNING", "SECURITY_MONITORING", 1095),
  def("SECURITY_INCIDENT_OPENED", "Incident de sécurité ouvert", "ERROR", "SECURITY_MONITORING", 2555),
  def("SECURITY_INCIDENT_UPDATED", "Incident de sécurité mis à jour", "WARNING", "SECURITY_MONITORING", 2555),
];

export const AUDIT_EVENT_CATALOG: Record<string, AuditEventDefinition> =
  Object.fromEntries(AUDIT_EVENT_LIST.map((item) => [item.event, item]));

export function getAuditEventDefinition(action: string): AuditEventDefinition | undefined {
  return AUDIT_EVENT_CATALOG[action];
}
