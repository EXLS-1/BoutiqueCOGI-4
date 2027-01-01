// lib/audit/events.ts
// ============================================
// AUDIT EVENT CATALOG — COUCHE DOMAINE
// ============================================
// Catalogue centralisé des définitions d'événements d'audit.
// Chaque événement est typé, documenté et gouverné (rétention, RBAC).
// ============================================

import {
  AUDIT_ACTIONS,
  AUDIT_DOMAINS,
  AUDIT_ROLES,
  AUDIT_SEVERITY,
} from "@/lib/audit/audit.types";
import type { AuditAction, AuditDomain, AuditRole, AuditSeverity } from "@/lib/audit/audit.types";

// ============================================
// 📋 INTERFACES
// ============================================

/**
 * Définition complète d'un type d'événement d'audit.
 * @remarks Utilisé pour la gouvernance, la rétention et le contrôle d'accès.
 */
export interface AuditEventDefinition {
  /** Identifiant unique de l'événement (ex: `AUTH_LOGIN`). */
  event: AuditAction;
  /** Libellé lisible (i18n). */
  label: string;
  /** Description détaillée (optionnelle). */
  description?: string;
  /** Niveau de sévérité. */
  severity: AuditSeverity;
  /** Domaine métier (ex: `AUTHENTICATION`). */
  domain: AuditDomain;
  /** Rôles autorisés à consulter cet événement. */
  whoCanView: AuditRole[];
  /** Rôles autorisés à supprimer cet événement. */
  whoCanDelete: AuditRole[];
  /** Permission requise pour la lecture. */
  requiredPermissionView: string;
  /** Permission requise pour la suppression. */
  requiredPermissionDelete: string;
  /** Niveau hiérarchique minimum pour consulter. */
  minRoleLevelView: number;
  /** Niveau hiérarchique minimum pour supprimer. */
  minRoleLevelDelete: number;
  /** Durée de rétention en jours. */
  retentionDays: number;
  /** Indique si l'événement est immuable (non supprimable). */
  isImmutable: boolean;
  /** Indique si l'événement est activement tracé. */
  enabled?: boolean;
}

// ============================================
// 👥 GROUPES DE RÔLES (RBAC)
// ============================================

/** Administrateurs (SUPER_ADMIN + ADMIN). */
const ADMINS: AuditRole[] = [AUDIT_ROLES.SUPER_ADMIN, AUDIT_ROLES.ADMIN];

/** Super-administrateurs uniquement. */
const SUPER: AuditRole[] = [AUDIT_ROLES.SUPER_ADMIN];

/** Administrateurs + Managers. */
const ADMINS_MANAGER: AuditRole[] = [
  AUDIT_ROLES.SUPER_ADMIN,
  AUDIT_ROLES.ADMIN,
  AUDIT_ROLES.MANAGER,
];

/** Administrateurs + Superviseurs. */
const ADMINS_SUPERVISOR: AuditRole[] = [
  AUDIT_ROLES.SUPER_ADMIN,
  AUDIT_ROLES.ADMIN,
  AUDIT_ROLES.SUPERVISOR,
];

/** Administrateurs + Managers + Superviseurs + Team Leaders. */
const ADMINS_TEAM: AuditRole[] = [
  AUDIT_ROLES.SUPER_ADMIN,
  AUDIT_ROLES.ADMIN,
  AUDIT_ROLES.MANAGER,
  AUDIT_ROLES.SUPERVISOR,
  AUDIT_ROLES.TEAM_LEADER,
];

// ============================================
// 🛠️ HELPER DE DÉFINITION
// ============================================

/**
 * Crée une définition d'événement d'audit avec valeurs par défaut.
 * @param event - Identifiant de l'événement (doit correspondre à `AUDIT_ACTIONS`).
 * @param label - Libellé lisible.
 * @param severity - Niveau de sévérité.
 * @param domain - Domaine métier.
 * @param retentionDays - Durée de rétention en jours.
 * @param options - Options additionnelles (RBAC, immutabilité, etc.).
 */
function def(
  event: AuditAction,
  label: string,
  severity: AuditSeverity,
  domain: AuditDomain,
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
    enabled: options.enabled ?? true,
  };
}

// ============================================
// 📚 CATALOGUE DES ÉVÉNEMENTS
// ============================================

/**
 * Liste exhaustive de tous les événements d'audit supportés.
 * @remarks Chaque entrée définit la gouvernance (rétention, RBAC, immutabilité).
 */
export const AUDIT_EVENT_LIST: AuditEventDefinition[] = [
  // ───────────────────────────────────────────
  // 🔐 AUTHENTIFICATION
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.AUTH_LOGIN, "Connexion utilisateur", AUDIT_SEVERITY.INFO, "AUTHENTICATION", 180, {
    whoCanView: [...ADMINS, AUDIT_ROLES.USER],
    minRoleLevelView: 7,
  }),
  def(AUDIT_ACTIONS.AUTH_FAILED, "Échec de connexion", AUDIT_SEVERITY.WARNING, "AUTHENTICATION", 365),
  def(AUDIT_ACTIONS.AUTH_LOGOUT, "Déconnexion utilisateur", AUDIT_SEVERITY.INFO, "AUTHENTICATION", 90, {
    whoCanView: [...ADMINS, AUDIT_ROLES.USER],
    minRoleLevelView: 7,
  }),
  def(AUDIT_ACTIONS.AUTH_PASSWORD_RESET, "Réinitialisation de mot de passe", AUDIT_SEVERITY.WARNING, "AUTHENTICATION", 730),
  def(AUDIT_ACTIONS.AUTH_2FA_ENABLED, "Activation du 2FA", AUDIT_SEVERITY.INFO, "AUTHENTICATION", 730),
  def(AUDIT_ACTIONS.AUTH_2FA_DISABLED, "Désactivation du 2FA", AUDIT_SEVERITY.WARNING, "AUTHENTICATION", 730),

  // ───────────────────────────────────────────
  // 👥 GESTION UTILISATEURS
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.USER_CREATED, "Création d'utilisateur", AUDIT_SEVERITY.INFO, "USER_MANAGEMENT", 730),
  def(AUDIT_ACTIONS.USER_UPDATED, "Modification d'utilisateur", AUDIT_SEVERITY.INFO, "USER_MANAGEMENT", 730),
  def(AUDIT_ACTIONS.USER_DELETED, "Suppression d'utilisateur", AUDIT_SEVERITY.CRITICAL, "USER_MANAGEMENT", 2555),
  def(AUDIT_ACTIONS.USER_BLOCKED, "Compte utilisateur bloqué", AUDIT_SEVERITY.ERROR, "USER_MANAGEMENT", 730),
  def(AUDIT_ACTIONS.USER_UNBLOCKED, "Compte utilisateur débloqué", AUDIT_SEVERITY.INFO, "USER_MANAGEMENT", 730),
  def(AUDIT_ACTIONS.USER_ROLE_CHANGED, "Modification du rôle d'un utilisateur", AUDIT_SEVERITY.ERROR, "ROLE_MANAGEMENT", 730),

  // ───────────────────────────────────────────
  // 🎭 GESTION DES RÔLES & PERMISSIONS
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.ROLE_CREATED, "Création de rôle", AUDIT_SEVERITY.WARNING, "ROLE_MANAGEMENT", 1095),
  def(AUDIT_ACTIONS.ROLE_UPDATED, "Modification de rôle", AUDIT_SEVERITY.WARNING, "ROLE_MANAGEMENT", 1095),
  def(AUDIT_ACTIONS.PERMISSION_CHANGED, "Modification d'une permission", AUDIT_SEVERITY.ERROR, "ROLE_MANAGEMENT", 1095),

  // ───────────────────────────────────────────
  // 📦 PRODUITS & CATALOGUE
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.PRODUCT_CREATED, "Création de produit", AUDIT_SEVERITY.INFO, "PRODUCT_MANAGEMENT", 365, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.PRODUCT_UPDATED, "Modification de produit", AUDIT_SEVERITY.INFO, "PRODUCT_MANAGEMENT", 365, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.PRODUCT_DELETED, "Suppression de produit", AUDIT_SEVERITY.ERROR, "PRODUCT_MANAGEMENT", 1095, {
    whoCanView: ADMINS_MANAGER,
  }),
  def(AUDIT_ACTIONS.PRODUCT_PUBLISHED, "Publication de produit", AUDIT_SEVERITY.INFO, "PRODUCT_MANAGEMENT", 365, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.PRODUCT_ARCHIVED, "Archivage de produit", AUDIT_SEVERITY.INFO, "PRODUCT_MANAGEMENT", 365, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.PRODUCT_STATUS_CHANGED, "Changement de statut produit", AUDIT_SEVERITY.INFO, "PRODUCT_MANAGEMENT", 365, {
    whoCanView: ADMINS_TEAM,
  }),

  // ───────────────────────────────────────────
  // 🛒 COMMANDES
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.ORDER_CREATED, "Commande créée", AUDIT_SEVERITY.INFO, "ORDER_MANAGEMENT", 1095, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.ORDER_UPDATED, "Commande modifiée", AUDIT_SEVERITY.INFO, "ORDER_MANAGEMENT", 1095, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.ORDER_CANCELLED, "Commande annulée", AUDIT_SEVERITY.WARNING, "ORDER_MANAGEMENT", 1095, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.ORDER_STATUS_CHANGED, "Statut de commande modifié", AUDIT_SEVERITY.INFO, "ORDER_MANAGEMENT", 1095, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.ORDER_REFUNDED, "Commande remboursée", AUDIT_SEVERITY.CRITICAL, "ORDER_MANAGEMENT", 2555, {
    whoCanView: ADMINS_MANAGER,
  }),

  // ───────────────────────────────────────────
  // 💳 PAIEMENTS & REMBOURSEMENTS
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.PAYMENT_INITIATED, "Paiement initié", AUDIT_SEVERITY.INFO, "PAYMENT", 1095),
  def(AUDIT_ACTIONS.PAYMENT_COMPLETED, "Paiement réussi", AUDIT_SEVERITY.INFO, "PAYMENT", 2555),
  def(AUDIT_ACTIONS.PAYMENT_FAILED, "Échec de paiement", AUDIT_SEVERITY.ERROR, "PAYMENT", 730),
  def(AUDIT_ACTIONS.PAYMENT_REFUNDED, "Remboursement effectué", AUDIT_SEVERITY.CRITICAL, "PAYMENT", 2555, {
    whoCanView: ADMINS_MANAGER,
  }),
  def(AUDIT_ACTIONS.PAYMENT_WEBHOOK_RECEIVED, "Webhook de paiement reçu", AUDIT_SEVERITY.INFO, "PAYMENT", 730),

  // ───────────────────────────────────────────
  // 📊 STOCK & INVENTAIRE
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.STOCK_UPDATED, "Stock mis à jour", AUDIT_SEVERITY.INFO, "INVENTORY", 365, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.STOCK_ADJUSTED, "Ajustement de stock", AUDIT_SEVERITY.WARNING, "INVENTORY", 1095, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.STOCK_RESERVED, "Stock réservé", AUDIT_SEVERITY.INFO, "INVENTORY", 180, {
    whoCanView: ADMINS_TEAM,
  }),
  def(AUDIT_ACTIONS.STOCK_RELEASED, "Réservation de stock libérée", AUDIT_SEVERITY.INFO, "INVENTORY", 180, {
    whoCanView: ADMINS_TEAM,
  }),

  // ───────────────────────────────────────────
  // ⚙️ PARAMÈTRES & SYSTÈME
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.SYSTEM_CONFIG_UPDATED, "Configuration système modifiée", AUDIT_SEVERITY.ERROR, "SETTINGS", 2555),

  // ───────────────────────────────────────────
  // 🛡️ GOUVERNANCE D'AUDIT & SÉCURITÉ
  // ───────────────────────────────────────────
  def(AUDIT_ACTIONS.AUDIT_APPROVAL_REQUESTED, "Demande d'approbation créée", AUDIT_SEVERITY.INFO, "AUDIT_GOVERNANCE", 1095),
  def(AUDIT_ACTIONS.AUDIT_APPROVAL_GRANTED, "Demande d'approbation approuvée", AUDIT_SEVERITY.WARNING, "AUDIT_GOVERNANCE", 1095),
  def(AUDIT_ACTIONS.AUDIT_APPROVAL_REJECTED, "Demande d'approbation rejetée", AUDIT_SEVERITY.WARNING, "AUDIT_GOVERNANCE", 1095),
  def(AUDIT_ACTIONS.AUDIT_APPROVAL_REVOKED, "Demande d'approbation révoquée", AUDIT_SEVERITY.WARNING, "AUDIT_GOVERNANCE", 1095),
];

// ============================================
// 🗂️ CATALOGUE INDEXÉ
// ============================================

/**
 * Catalogue indexé par identifiant d'événement pour accès O(1).
 * @remarks Généré automatiquement depuis `AUDIT_EVENT_LIST`.
 */
export const AUDIT_EVENT_CATALOG: Partial<Record<AuditAction, AuditEventDefinition>> =
  Object.fromEntries(AUDIT_EVENT_LIST.map((item) => [item.event, item])) as Partial<
    Record<AuditAction, AuditEventDefinition>
  >;

// ============================================
// 🔍 HELPERS DE RECHERCHE
// ============================================

/**
 * Récupère la définition d'un événement d'audit par son identifiant.
 * @param action - Identifiant de l'action (ex: `AUTH_LOGIN`).
 * @returns Définition de l'événement ou `undefined` si non trouvé.
 */
export function getAuditEventDefinition(action: AuditAction | string): AuditEventDefinition | undefined {
  return AUDIT_EVENT_CATALOG[action as AuditAction];
}

/**
 * Vérifie si un événement d'audit est défini dans le catalogue.
 * @param action - Identifiant de l'action.
 * @returns `true` si l'événement est défini, `false` sinon.
 */
export function isAuditEventDefined(action: AuditAction | string): boolean {
  return action in AUDIT_EVENT_CATALOG;
}

/**
 * Récupère tous les événements d'un domaine spécifique.
 * @param domain - Domaine métier (ex: `AUTHENTICATION`).
 * @returns Liste des définitions d'événements du domaine.
 */
export function getAuditEventsByDomain(domain: AuditDomain): AuditEventDefinition[] {
  return AUDIT_EVENT_LIST.filter((item) => item.domain === domain);
}

/**
 * Récupère tous les événements d'une sévérité spécifique.
 * @param severity - Niveau de sévérité (ex: `CRITICAL`).
 * @returns Liste des définitions d'événements de cette sévérité.
 */
export function getAuditEventsBySeverity(severity: AuditSeverity): AuditEventDefinition[] {
  return AUDIT_EVENT_LIST.filter((item) => item.severity === severity);
}
