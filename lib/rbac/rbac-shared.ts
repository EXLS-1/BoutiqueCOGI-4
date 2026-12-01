/**
 * @file lib/rbac/rbac-shared.ts
 * @description Logique de transfert et de partage temporaire de permissions entre rôles.
 *
 * Règles fondamentales :
 * - SUPER_ADMIN ne peut jamais être impliqué dans un partage (ni donneur, ni receveur).
 * - Un rôle ne peut partager qu'une permission qu'il possède lui-même.
 * - Un rôle ne peut partager qu'avec un rôle de niveau inférieur ou égal au sien.
 * - Le partage est toujours temporaire (expiresAt obligatoire).
 * - Un partage peut être révoqué à tout moment par son auteur ou un supérieur.
 * - Les permissions partagées ne sont pas re-partageables (pas de chaîne de délégation).
 */

import { ROLES, type Role, ROLE_LEVELS, canManageRole } from "./rbac"
import { hasPermission, type PermissionCode, PERMISSION_MATRIX } from "./rbac-permissions"

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

export type SharedPermissionStatus = "active" | "expired" | "revoked"

export interface SharedPermission {
  /** Identifiant unique du partage */
  id:            string
  /** Rôle qui partage la permission */
  grantorRole:   Role
  /** Identifiant de l'utilisateur qui partage */
  grantorUserId: string
  /** Rôle qui reçoit la permission */
  granteeRole:   Role
  /** Identifiant de l'utilisateur qui reçoit */
  granteeUserId: string
  /** Code de la permission partagée */
  permissionCode: PermissionCode
  /** Raison du partage */
  reason:        string
  /** Date de début */
  grantedAt:     Date
  /** Date d'expiration (obligatoire) */
  expiresAt:     Date
  /** Statut courant */
  status:        SharedPermissionStatus
  /** Date de révocation (si révoquée) */
  revokedAt?:    Date
  /** Utilisateur ayant révoqué */
  revokedBy?:    string
  /** Note de révocation */
  revokeNote?:   string
  /** Permission re-partageable ? Toujours false (sécurité) */
  readonly isRedelegatable: false
}

export interface SharePermissionInput {
  grantorRole:    Role
  grantorUserId:  string
  granteeRole:    Role
  granteeUserId:  string
  permissionCode: PermissionCode
  reason:         string
  /** Durée max : 72h, durée min : 5min */
  expiresAt:      Date
}

export type SharePermissionResult =
  | { ok: true;  share: SharedPermission }
  | { ok: false; error: SharePermissionError }

export type SharePermissionError =
  | "SUPER_ADMIN_CANNOT_SHARE"
  | "SUPER_ADMIN_CANNOT_RECEIVE"
  | "GRANTOR_LACKS_PERMISSION"
  | "GRANTEE_ALREADY_HAS_PERMISSION"
  | "CANNOT_SHARE_UPWARD"
  | "DURATION_TOO_SHORT"
  | "DURATION_TOO_LONG"
  | "DANGEROUS_PERMISSION_NOT_SHAREABLE"
  | "SAME_USER"
  | "SHARE_LIMIT_REACHED"

export interface RevokeShareInput {
  shareId:     string
  revokedBy:   string
  revokedByRole: Role
  note?:       string
}

export type RevokeShareResult =
  | { ok: true;  share: SharedPermission }
  | { ok: false; error: "SHARE_NOT_FOUND" | "SHARE_ALREADY_ENDED" | "CANNOT_REVOKE" }

// ─────────────────────────────────────────────────────────────
// CONFIGURATION DU PARTAGE
// ─────────────────────────────────────────────────────────────

export const SHARE_CONFIG = {
  /** Durée minimale d'un partage (5 minutes) */
  MIN_DURATION_MS:     5 * 60 * 1000,
  /** Durée maximale d'un partage (72 heures) */
  MAX_DURATION_MS:     72 * 60 * 60 * 1000,
  /** Nombre max de partages actifs simultanés par utilisateur donneur */
  MAX_ACTIVE_SHARES_PER_GRANTOR: 5,
  /** Permissions dangereuses non-partageables (même entre rôles autorisés) */
  NON_SHAREABLE_PERMISSIONS: new Set<PermissionCode>([
    "system:full_access",
    "rbac:role_assign",
    "rbac:role_config_write",
    "rbac:permission_override",
    "users:delete_any",
    "auth:manage_password_policy",
    "payments:manage",
    "returns:process_refund",
    "media:delete_any",
  ]),
} as const

// ─────────────────────────────────────────────────────────────
// RÈGLES DE COMPATIBILITÉ DE PARTAGE
// Définit quels rôles peuvent partager avec quels autres rôles.
// SUPER_ADMIN exclu de toutes les règles.
// ─────────────────────────────────────────────────────────────

type ShareCompatibilityMap = Partial<Record<Role, Role[]>>

/** Map : rôle donneur → liste des rôles receveurs autorisés */
export const SHARE_COMPATIBILITY: ShareCompatibilityMap = {
  ADMIN:       ["MANAGER", "SUPERVISOR", "TEAM_LEADER", "AGENT"],
  MANAGER:     ["SUPERVISOR", "TEAM_LEADER"],
  SUPERVISOR:  ["TEAM_LEADER", "AGENT"],
  TEAM_LEADER: ["AGENT"],
  // AGENT, USER, GUEST ne peuvent pas partager
}

/**
 * Vérifie si un rôle peut partager des permissions avec un autre.
 */
export function canShareWith(grantorRole: Role, granteeRole: Role): boolean {
  if (grantorRole === ROLES.SUPER_ADMIN || granteeRole === ROLES.SUPER_ADMIN) return false
  const allowed = SHARE_COMPATIBILITY[grantorRole]
  if (!allowed) return false
  return allowed.includes(granteeRole)
}

// ─────────────────────────────────────────────────────────────
// CRÉATION D'UN PARTAGE
// ─────────────────────────────────────────────────────────────

/**
 * Valide et crée un partage de permission temporaire.
 * Ne persiste pas en base — la persistance est gérée côté service.
 */
export function createSharedPermission(
  input: SharePermissionInput,
  activeSharesOfGrantor: SharedPermission[] = [],
): SharePermissionResult {
  const { grantorRole, grantorUserId, granteeRole, granteeUserId, permissionCode, reason, expiresAt } = input

  // ── Garde SUPER_ADMIN ───────────────────────────────────
  if (grantorRole === ROLES.SUPER_ADMIN) {
    return { ok: false, error: "SUPER_ADMIN_CANNOT_SHARE" }
  }
  if (granteeRole === ROLES.SUPER_ADMIN) {
    return { ok: false, error: "SUPER_ADMIN_CANNOT_RECEIVE" }
  }

  // ── Même utilisateur ────────────────────────────────────
  if (grantorUserId === granteeUserId) {
    return { ok: false, error: "SAME_USER" }
  }

  // ── Compatibilité de rôles ──────────────────────────────
  if (!canShareWith(grantorRole, granteeRole)) {
    return { ok: false, error: "CANNOT_SHARE_UPWARD" }
  }

  // ── Le donneur possède la permission ────────────────────
  if (!hasPermission(grantorRole, permissionCode)) {
    return { ok: false, error: "GRANTOR_LACKS_PERMISSION" }
  }

  // ── Le receveur ne possède pas déjà la permission ───────
  if (hasPermission(granteeRole, permissionCode)) {
    return { ok: false, error: "GRANTEE_ALREADY_HAS_PERMISSION" }
  }

  // ── Permission non partageable ───────────────────────────
  if (SHARE_CONFIG.NON_SHAREABLE_PERMISSIONS.has(permissionCode)) {
    return { ok: false, error: "DANGEROUS_PERMISSION_NOT_SHAREABLE" }
  }

  // ── Durée ────────────────────────────────────────────────
  const now = new Date()
  const durationMs = expiresAt.getTime() - now.getTime()

  if (durationMs < SHARE_CONFIG.MIN_DURATION_MS) {
    return { ok: false, error: "DURATION_TOO_SHORT" }
  }
  if (durationMs > SHARE_CONFIG.MAX_DURATION_MS) {
    return { ok: false, error: "DURATION_TOO_LONG" }
  }

  // ── Limite de partages actifs ────────────────────────────
  const activeCount = activeSharesOfGrantor.filter(
    (s) => s.status === "active" && s.grantorUserId === grantorUserId,
  ).length

  if (activeCount >= SHARE_CONFIG.MAX_ACTIVE_SHARES_PER_GRANTOR) {
    return { ok: false, error: "SHARE_LIMIT_REACHED" }
  }

  // ── Création ─────────────────────────────────────────────
  const share: SharedPermission = {
    id:              crypto.randomUUID(),
    grantorRole,
    grantorUserId,
    granteeRole,
    granteeUserId,
    permissionCode,
    reason,
    grantedAt:       now,
    expiresAt,
    status:          "active",
    isRedelegatable: false,
  }

  return { ok: true, share }
}

// ─────────────────────────────────────────────────────────────
// RÉVOCATION D'UN PARTAGE
// ─────────────────────────────────────────────────────────────

/**
 * Révoque un partage de permission.
 * Peut être révoqué par : le donneur original, un supérieur hiérarchique, ou un admin.
 */
export function revokeSharedPermission(
  share: SharedPermission,
  input: RevokeShareInput,
): RevokeShareResult {
  if (!share) {
    return { ok: false, error: "SHARE_NOT_FOUND" }
  }

  if (share.status !== "active") {
    return { ok: false, error: "SHARE_ALREADY_ENDED" }
  }

  // Peut révoquer si : donneur original OU supérieur hiérarchique OU admin/super_admin
  const canRevoke =
    input.revokedBy === share.grantorUserId ||
    canManageRole(input.revokedByRole, share.grantorRole) ||
    input.revokedByRole === ROLES.ADMIN ||
    input.revokedByRole === ROLES.SUPER_ADMIN

  if (!canRevoke) {
    return { ok: false, error: "CANNOT_REVOKE" }
  }

  const revoked: SharedPermission = {
    ...share,
    status:    "revoked",
    revokedAt: new Date(),
    revokedBy: input.revokedBy,
    revokeNote: input.note,
  }

  return { ok: true, share: revoked }
}

// ─────────────────────────────────────────────────────────────
// RÉSOLUTION DES PERMISSIONS EFFECTIVES
// ─────────────────────────────────────────────────────────────

/**
 * Résout les permissions effectives d'un utilisateur en combinant :
 * 1. Les permissions de base du rôle (PERMISSION_MATRIX)
 * 2. Les PermissionOverride persistés en base
 * 3. Les SharedPermission actifs reçus
 *
 * @param role            Rôle de l'utilisateur
 * @param userId          ID de l'utilisateur
 * @param dbOverrides     Overrides persistés (depuis PermissionOverride en base)
 * @param activeShares    Partages actifs reçus par cet utilisateur
 * @returns               Map code → boolean des permissions effectives
 */
export function resolveEffectivePermissions(
  role: Role,
  userId: string,
  dbOverrides: Partial<Record<PermissionCode, boolean>> = {},
  activeShares: SharedPermission[] = [],
): Record<PermissionCode, boolean> {
  // 1. Base : permissions du rôle
  const base = { ...(PERMISSION_MATRIX[role] as Record<PermissionCode, boolean>) }

  // 2. DB overrides (PermissionOverride, incluant expiresAt côté service)
  for (const [code, granted] of Object.entries(dbOverrides)) {
    if (granted !== undefined) base[code] = granted
  }

  // 3. SharedPermissions actifs, non expirés, pour cet utilisateur
  const now = new Date()
  for (const share of activeShares) {
    if (
      share.granteeUserId === userId &&
      share.status === "active" &&
      share.expiresAt > now
    ) {
      base[share.permissionCode] = true
    }
  }

  return base
}

/**
 * Vérifie si un utilisateur possède une permission compte tenu de ses partages actifs.
 */
export function userHasPermission(
  role: Role,
  userId: string,
  code: PermissionCode,
  dbOverrides: Partial<Record<PermissionCode, boolean>> = {},
  activeShares: SharedPermission[] = [],
): boolean {
  const effective = resolveEffectivePermissions(role, userId, dbOverrides, activeShares)
  return effective[code] ?? false
}

// ─────────────────────────────────────────────────────────────
// EXPIRATION AUTOMATIQUE
// ─────────────────────────────────────────────────────────────

/**
 * Marque les partages expirés dans une liste (utilitaire pur, sans I/O).
 * À appeler périodiquement côté service (cron ou middleware).
 */
export function expireShares(shares: SharedPermission[]): SharedPermission[] {
  const now = new Date()
  return shares.map((s) => {
    if (s.status === "active" && s.expiresAt <= now) {
      return { ...s, status: "expired" as SharedPermissionStatus }
    }
    return s
  })
}

/**
 * Filtre les partages actifs et non expirés pour un utilisateur receveur.
 */
export function getActiveSharesForUser(
  userId: string,
  shares: SharedPermission[],
): SharedPermission[] {
  const now = new Date()
  return shares.filter(
    (s) =>
      s.granteeUserId === userId &&
      s.status === "active" &&
      s.expiresAt > now,
  )
}

/**
 * Filtre les partages accordés par un utilisateur donneur.
 */
export function getSharesGrantedBy(
  userId: string,
  shares: SharedPermission[],
): SharedPermission[] {
  return shares.filter((s) => s.grantorUserId === userId)
}

// ─────────────────────────────────────────────────────────────
// MESSAGES D'ERREUR LISIBLES
// ─────────────────────────────────────────────────────────────

export const SHARE_ERROR_MESSAGES: Record<SharePermissionError, string> = {
  SUPER_ADMIN_CANNOT_SHARE:         "Le Super Administrateur ne peut pas déléguer de permissions.",
  SUPER_ADMIN_CANNOT_RECEIVE:       "Le Super Administrateur ne peut pas recevoir de permissions partagées.",
  GRANTOR_LACKS_PERMISSION:         "Vous ne possédez pas la permission que vous tentez de partager.",
  GRANTEE_ALREADY_HAS_PERMISSION:   "L'utilisateur cible possède déjà cette permission.",
  CANNOT_SHARE_UPWARD:              "Vous ne pouvez partager des permissions qu'avec des rôles subordonnés.",
  DURATION_TOO_SHORT:               "La durée minimale d'un partage est de 5 minutes.",
  DURATION_TOO_LONG:                "La durée maximale d'un partage est de 72 heures.",
  DANGEROUS_PERMISSION_NOT_SHAREABLE: "Cette permission est trop sensible pour être partagée.",
  SAME_USER:                        "Vous ne pouvez pas partager une permission avec vous-même.",
  SHARE_LIMIT_REACHED:              `Limite de ${SHARE_CONFIG.MAX_ACTIVE_SHARES_PER_GRANTOR} partages actifs atteinte.`,
}
