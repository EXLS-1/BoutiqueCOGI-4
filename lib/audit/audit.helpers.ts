// lib/audit/helpers.ts
// ============================================
// AUDIT HELPERS — COUCHE APPLICATIVE (FACADE)
// ============================================
// Helpers de haut niveau pour tracer les actions métier courantes.
// Simplifie l'appel à `logAudit` avec des signatures typées et sémantiques.
// ============================================

import { logAudit } from "@/server/service/auditlog-service";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_SEVERITY,
} from "@/lib/audit/audit.types";
import type { Role } from "@/lib/rbac/rbac";

// ============================================
// 🔐 AUTHENTIFICATION
// ============================================

/**
 * Trace une tentative de connexion utilisateur.
 * @param userId - Identifiant de l'utilisateur.
 * @param success - Indique si la connexion a réussi.
 * @param metadata - Contexte additionnel (IP, user-agent, etc.).
 */
export async function auditLogin(
  userId: string,
  success: boolean,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await logAudit({
    userId,
    action: success ? AUDIT_ACTIONS.AUTH_LOGIN : AUDIT_ACTIONS.AUTH_FAILED,
    entity: AUDIT_ENTITIES.USER,
    entityId: userId,
    success,
    severity: success ? AUDIT_SEVERITY.INFO : AUDIT_SEVERITY.WARNING,
    metadata,
  });
}

/**
 * Trace une déconnexion utilisateur.
 * @param userId - Identifiant de l'utilisateur.
 */
export async function auditLogout(userId: string): Promise<void> {
  await logAudit({
    userId,
    action: AUDIT_ACTIONS.AUTH_LOGOUT,
    entity: AUDIT_ENTITIES.USER,
    entityId: userId,
    success: true,
    severity: AUDIT_SEVERITY.INFO,
  });
}

// ============================================
// 👥 UTILISATEURS
// ============================================

/**
 * Trace une action sur un utilisateur (création, modification, suppression, etc.).
 * @param action - Type d'action effectuée.
 * @param targetUserId - Identifiant de l'utilisateur cible.
 * @param actorUserId - Identifiant de l'acteur (qui a effectué l'action).
 * @param changes - Anciennes et nouvelles valeurs (pour traçabilité).
 */
export async function auditUserAction(
  action: "created" | "updated" | "deleted" | "blocked" | "unblocked",
  targetUserId: string,
  actorUserId: string,
  changes?: { oldValue?: unknown; newValue?: unknown },
): Promise<void> {
  const actionMap = {
    created: AUDIT_ACTIONS.USER_CREATED,
    updated: AUDIT_ACTIONS.USER_UPDATED,
    deleted: AUDIT_ACTIONS.USER_DELETED,
    blocked: AUDIT_ACTIONS.USER_BLOCKED,
    unblocked: AUDIT_ACTIONS.USER_UNBLOCKED,
  } as const;

  await logAudit({
    userId: actorUserId,
    action: actionMap[action],
    entity: AUDIT_ENTITIES.USER,
    entityId: targetUserId,
    oldValue: changes?.oldValue,
    newValue: changes?.newValue,
    success: true,
    severity: action === "deleted" ? AUDIT_SEVERITY.WARNING : AUDIT_SEVERITY.INFO,
  });
}

/**
 * Trace un changement de rôle utilisateur.
 * @param targetUserId - Identifiant de l'utilisateur cible.
 * @param actorUserId - Identifiant de l'acteur.
 * @param oldRole - Ancien rôle.
 * @param newRole - Nouveau rôle.
 */
export async function auditRoleChange(
  targetUserId: string,
  actorUserId: string,
  oldRole: Role,
  newRole: Role,
): Promise<void> {
  await logAudit({
    userId: actorUserId,
    action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
    entity: AUDIT_ENTITIES.USER,
    entityId: targetUserId,
    oldValue: { role: oldRole },
    newValue: { role: newRole },
    success: true,
    severity: AUDIT_SEVERITY.WARNING,
    details: `Rôle changé de ${oldRole} à ${newRole}`,
  });
}

// ============================================
// 📦 PRODUITS
// ============================================

/**
 * Trace une action sur un produit (création, modification, suppression, etc.).
 * @param action - Type d'action effectuée.
 * @param productId - Identifiant du produit.
 * @param userId - Identifiant de l'acteur.
 * @param changes - Anciennes et nouvelles valeurs.
 */
export async function auditProductAction(
  action: "created" | "updated" | "deleted" | "published" | "archived",
  productId: string,
  userId: string,
  changes?: { oldValue?: unknown; newValue?: unknown },
): Promise<void> {
  const actionMap = {
    created: AUDIT_ACTIONS.PRODUCT_CREATED,
    updated: AUDIT_ACTIONS.PRODUCT_UPDATED,
    deleted: AUDIT_ACTIONS.PRODUCT_DELETED,
    published: AUDIT_ACTIONS.PRODUCT_PUBLISHED,
    archived: AUDIT_ACTIONS.PRODUCT_ARCHIVED,
  } as const;

  await logAudit({
    userId,
    action: actionMap[action],
    entity: AUDIT_ENTITIES.PRODUCT,
    entityId: productId,
    oldValue: changes?.oldValue,
    newValue: changes?.newValue,
    success: true,
    severity: action === "deleted" ? AUDIT_SEVERITY.WARNING : AUDIT_SEVERITY.INFO,
  });
}

// ============================================
// 🛒 COMMANDES
// ============================================

/**
 * Trace une action sur une commande (création, modification, annulation, etc.).
 * @param action - Type d'action effectuée.
 * @param orderId - Identifiant de la commande.
 * @param userId - Identifiant de l'acteur.
 * @param changes - Anciennes et nouvelles valeurs.
 */
export async function auditOrderAction(
  action: "created" | "updated" | "cancelled" | "status_changed" | "refunded",
  orderId: string,
  userId: string,
  changes?: { oldValue?: unknown; newValue?: unknown },
): Promise<void> {
  const actionMap = {
    created: AUDIT_ACTIONS.ORDER_CREATED,
    updated: AUDIT_ACTIONS.ORDER_UPDATED,
    cancelled: AUDIT_ACTIONS.ORDER_CANCELLED,
    status_changed: AUDIT_ACTIONS.ORDER_STATUS_CHANGED,
    refunded: AUDIT_ACTIONS.ORDER_REFUNDED,
  } as const;

  await logAudit({
    userId,
    action: actionMap[action],
    entity: AUDIT_ENTITIES.ORDER,
    entityId: orderId,
    oldValue: changes?.oldValue,
    newValue: changes?.newValue,
    success: true,
    severity:
      action === "cancelled" || action === "refunded"
        ? AUDIT_SEVERITY.WARNING
        : AUDIT_SEVERITY.INFO,
  });
}

// ============================================
// 💳 PAIEMENTS
// ============================================

/**
 * Trace une action sur un paiement (initiation, complétion, échec, remboursement).
 * @param action - Type d'action effectuée.
 * @param paymentId - Identifiant du paiement.
 * @param orderId - Identifiant de la commande associée.
 * @param userId - Identifiant de l'acteur.
 * @param metadata - Contexte additionnel.
 */
export async function auditPaymentAction(
  action: "initiated" | "completed" | "failed" | "refunded",
  paymentId: string,
  orderId: string,
  userId: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  const actionMap = {
    initiated: AUDIT_ACTIONS.PAYMENT_INITIATED,
    completed: AUDIT_ACTIONS.PAYMENT_COMPLETED,
    failed: AUDIT_ACTIONS.PAYMENT_FAILED,
    refunded: AUDIT_ACTIONS.PAYMENT_REFUNDED,
  } as const;

  await logAudit({
    userId,
    action: actionMap[action],
    entity: AUDIT_ENTITIES.PAYMENT,
    entityId: paymentId,
    metadata: { ...metadata, orderId },
    success: action !== "failed",
    severity: action === "failed" ? AUDIT_SEVERITY.ERROR : AUDIT_SEVERITY.INFO,
  });
}

// ============================================
// 📊 STOCK
// ============================================

/**
 * Trace une action sur le stock (mise à jour, réservation, libération, ajustement).
 * @param action - Type d'action effectuée.
 * @param productId - Identifiant du produit.
 * @param userId - Identifiant de l'acteur.
 * @param changes - Détails du changement de quantité.
 */
export async function auditStockAction(
  action: "updated" | "reserved" | "released" | "adjusted",
  productId: string,
  userId: string,
  changes: { oldValue: number; newValue: number; reason?: string },
): Promise<void> {
  const actionMap = {
    updated: AUDIT_ACTIONS.STOCK_UPDATED,
    reserved: AUDIT_ACTIONS.STOCK_RESERVED,
    released: AUDIT_ACTIONS.STOCK_RELEASED,
    adjusted: AUDIT_ACTIONS.STOCK_ADJUSTED,
  } as const;

  await logAudit({
    userId,
    action: actionMap[action],
    entity: AUDIT_ENTITIES.STOCK,
    entityId: productId,
    oldValue: { quantity: changes.oldValue },
    newValue: { quantity: changes.newValue },
    metadata: { reason: changes.reason },
    success: true,
    severity: AUDIT_SEVERITY.INFO,
  });
}
