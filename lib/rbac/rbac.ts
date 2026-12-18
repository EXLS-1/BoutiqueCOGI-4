// lib/rbac/rbac.ts

/**
 * @file lib/rbac/rbac.ts
 * @description Définition canonique des rôles, niveaux et hiérarchie RBAC.
 * Source de vérité : contract.prisma → native_enum Role
 *
 * Hiérarchie (ordre croissant = moins de privilèges) :
 *   1 SUPER_ADMIN → 2 ADMIN → 3 MANAGER → 4 SUPERVISOR
 *   → 5 TEAM_LEADER → 6 AGENT → 7 USER → 8 GUEST
 */

import "server-only";
import { currentUser } from "@clerk/nextjs/server";

// ─────────────────────────────────────────────────────────────
// RESTRICTIONS
// ─────────────────────────────────────────────────────────────

// Restriction codes follow the pattern "resource:action"
// These are the complete list of restriction codes used in the system
export const RESTRICTIONS = [
  "users:read",
  "users:write",
  "users:delete",
  "products:read",
  "products:write",
  "products:delete",
  "orders:read",
  "orders:write",
  "orders:delete",
  "finance:read",
  "finance:write",
  "config:read",
  "config:write",
  "inventory:read",
  "inventory:write",
  "returns:read",
  "returns:write",
  "payments:read",
  "payments:write",
  "security:read",
  "security:write",
  "analytics:read",
  "config_write",
] as const

export type Restriction = (typeof RESTRICTIONS)[number]

export type PermissionCode = string

export const ROLES = {
  SUPER_ADMIN:  "SUPER_ADMIN",
  ADMIN:        "ADMIN",
  MANAGER:      "MANAGER",
  SUPERVISOR:   "SUPERVISOR",
  TEAM_LEADER:  "TEAM_LEADER",
  AGENT:        "AGENT",
  USER:         "USER",
  GUEST:        "GUEST",
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

// ─────────────────────────────────────────────────────────────
// NIVEAUX  (1 = plus puissant, 8 = moins puissant)
// ─────────────────────────────────────────────────────────────

export const ROLE_LEVELS: Record<Role, number> = {
  SUPER_ADMIN:  1,
  ADMIN:        2,
  MANAGER:      3,
  SUPERVISOR:   4,
  TEAM_LEADER:  5,
  AGENT:        6,
  USER:         7,
  GUEST:        8,
}

/**
 * Vérifie si un rôle est un administrateur (ADMIN) ou un super administrateur (SUPER_ADMIN).
 * Renvoie true si le niveau du rôle est 1 (SUPER_ADMIN) ou 2 (ADMIN).
 */
export function isAdminOrSuperAdmin(role: Role): boolean {
  return role === ROLES.SUPER_ADMIN || role === ROLES.ADMIN
}

// ─────────────────────────────────────────────────────────────
// MÉTADONNÉES  (description, cardinalité, domaine)
// ─────────────────────────────────────────────────────────────

export type RoleCardinality = "unique" | "multiple"

export interface RoleMeta {
  name:        Role
  level:       number
  label:       string
  cardinality: RoleCardinality
  /** true = compte non connecté */
  isGuest:     boolean
  /** true = peut accéder au dashboard admin */
  isStaff:     boolean
  description: string
  domain:      string[]
}

export const ROLE_META: Record<Role, RoleMeta> = {
  SUPER_ADMIN: {
    name:        "SUPER_ADMIN",
    level:       1,
    label:       "Super Administrateur",
    cardinality: "unique",
    isGuest:     false,
    isStaff:     true,
    description: "Compte unique. Plein pouvoir sans restriction. Valide l'attribution des rôles et gère tous les aspects du projet.",
    domain:      ["system", "rbac", "users", "products", "orders", "finance", "security", "config"],
  },
  ADMIN: {
    name:        "ADMIN",
    level:       2,
    label:       "Administrateur",
    cardinality: "unique",
    isGuest:     false,
    isStaff:     true,
    description: "Compte unique. Gère tous les aspects sauf la validation d'attribution de rôles. Responsable sécurité et paramètres d'usage.",
    domain:      ["users", "products", "orders", "finance", "security", "config", "policy"],
  },
  MANAGER: {
    name:        "MANAGER",
    level:       3,
    label:       "Manager",
    cardinality: "multiple",
    isGuest:     false,
    isStaff:     true,
    description: "Responsable finance, trésorerie et comptabilité.",
    domain:      ["finance", "treasury", "accounting", "invoices", "payments", "reports"],
  },
  SUPERVISOR: {
    name:        "SUPERVISOR",
    level:       4,
    label:       "Superviseur",
    cardinality: "multiple",
    isGuest:     false,
    isStaff:     true,
    description: "Gère les retours de marchandises problématiques et les remboursements.",
    domain:      ["returns", "refunds", "orders"],
  },
  TEAM_LEADER: {
    name:        "TEAM_LEADER",
    level:       5,
    label:       "Chef d'équipe",
    cardinality: "multiple",
    isGuest:     false,
    isStaff:     true,
    description: "Gère les agents de livraison et de vente à domicile. Visibilité profil propre + profils clients en attente + activité agents.",
    domain:      ["delivery", "home_sales", "agents", "orders_pending"],
  },
  AGENT: {
    name:        "AGENT",
    level:       6,
    label:       "Agent",
    cardinality: "multiple",
    isGuest:     false,
    isStaff:     true,
    description: "Livraison et vente à domicile. Visibilité profil propre + profils clients en attente de livraison/vente.",
    domain:      ["delivery", "home_sales", "orders_assigned"],
  },
  USER: {
    name:        "USER",
    level:       7,
    label:       "Utilisateur",
    cardinality: "multiple",
    isGuest:     false,
    isStaff:     false,
    description: "Compte connecté. Accès profil propre, catalogue, wishlist, panier, commandes.",
    domain:      ["profile", "products", "wishlist", "cart", "orders"],
  },
  GUEST: {
    name:        "GUEST",
    level:       8,
    label:       "Invité",
    cardinality: "multiple",
    isGuest:     true,
    isStaff:     false,
    description: "Non connecté. Accès catalogue et wishlist de session uniquement.",
    domain:      ["products", "wishlist_session"],
  },
}

// ─────────────────────────────────────────────────────────────
// FONCTIONS D'USAGE
// ─────────────────────────────────────────────────────────────

/**
 * Retourne le niveau numérique d'un rôle (1 = plus fort, 8 = plus faible).
 */
export function getRoleLevel(role: Role): number {
  return ROLE_LEVELS[role]
}

/**
 * Compare deux rôles : true si `a` a plus de privilèges que `b`.
 * (niveau de `a` < niveau de `b`)
 */
export function isHigherRole(a: Role, b: Role): boolean {
  return ROLE_LEVELS[a] < ROLE_LEVELS[b]
}

/**
 * Compare deux rôles : true si `a` a au moins autant de privilèges que `b`.
 */
export function isAtLeastRole(a: Role, b: Role): boolean {
  return ROLE_LEVELS[a] <= ROLE_LEVELS[b]
}

/**
 * Retourne true si le rôle est un staff interne (accès dashboard).
 */
export function isStaffRole(role: Role): boolean {
  return ROLE_META[role].isStaff
}

/**
 * Retourne true si le rôle est un compte non-connecté.
 */
export function isGuestRole(role: Role): boolean {
  return ROLE_META[role].isGuest
}

/**
 * Retourne true si le rôle est unique (un seul compte autorisé).
 */
export function isUniqueRole(role: Role): boolean {
  return ROLE_META[role].cardinality === "unique"
}

/**
 * Retourne tous les rôles ayant un niveau ≤ maxLevel (plus puissants ou égaux).
 */
export function getRolesUpTo(maxLevel: number): Role[] {
  return (Object.entries(ROLE_LEVELS) as [Role, number][])
    .filter(([, lvl]) => lvl <= maxLevel)
    .sort((a, b) => a[1] - b[1])
    .map(([role]) => role)
}

/**
 * Retourne tous les rôles ayant un niveau ≥ minLevel (moins puissants ou égaux).
 */
export function getRolesFrom(minLevel: number): Role[] {
  return (Object.entries(ROLE_LEVELS) as [Role, number][])
    .filter(([, lvl]) => lvl >= minLevel)
    .sort((a, b) => a[1] - b[1])
    .map(([role]) => role)
}

/**
 * Retourne les rôles subordonnés à un rôle donné (niveau strictement supérieur).
 */
export function getSubordinateRoles(role: Role): Role[] {
  const level = ROLE_LEVELS[role]
  return getRolesFrom(level + 1)
}

/**
 * Retourne les rôles supérieurs à un rôle donné (niveau strictement inférieur).
 */
export function getSuperiorRoles(role: Role): Role[] {
  const level = ROLE_LEVELS[role]
  return getRolesUpTo(level - 1)
}

/**
 * Vérifie si un rôle peut gérer (éditer/supprimer) un autre rôle.
 * Règle : on ne peut gérer qu'un rôle de niveau strictement plus bas.
 * Exception : SUPER_ADMIN peut tout gérer.
 */
export function canManageRole(actor: Role, target: Role): boolean {
  if (actor === ROLES.SUPER_ADMIN) return true
  if (target === ROLES.SUPER_ADMIN) return false
  return ROLE_LEVELS[actor] < ROLE_LEVELS[target]
}

/**
 * Vérifie si un acteur peut assigner un rôle à un autre utilisateur.
 * Seul SUPER_ADMIN peut valider l'attribution de rôle.
 */
export function canAssignRole(actor: Role, _targetRole: Role): boolean {
  void _targetRole
  return actor === ROLES.SUPER_ADMIN
}

/**
 * Retourne les métadonnées d'un rôle.
 */
export function getRoleMeta(role: Role): RoleMeta {
  return ROLE_META[role]
}

/**
 * Retourne la liste triée de tous les rôles du plus au moins privilégié.
 */
export function getAllRolesSorted(): Role[] {
  return (Object.entries(ROLE_LEVELS) as [Role, number][])
    .sort((a, b) => a[1] - b[1])
    .map(([role]) => role)
}

/**
 * Parse une valeur inconnue en Role typé (throws si invalide).
 */
export function parseRole(value: unknown): Role {
  if (typeof value === "string" && value in ROLE_LEVELS) {
    return value as Role
  }
  throw new Error(`Invalid role: "${value}"`)
}

/**
 * Parse une valeur inconnue en Role typé (retourne null si invalide).
 */
export function tryParseRole(value: unknown): Role | null {
  try {
    return parseRole(value)
  } catch {
    return null
  }
}

/** Obtient la valeur numérique d'une restriction. */
export function getNumericRestriction(restriction: Restriction): number | null {
  const restrictionValueMap: Record<Restriction, number> = {
    "users:read": 1,
    "users:write": 2,
    "users:delete": 3,
    "products:read": 4,
    "products:write": 5,
    "products:delete": 6,
    "orders:read": 7,
    "orders:write": 8,
    "orders:delete": 9,
    "finance:read": 10,
    "finance:write": 11,
    "config:read": 12,
    "config:write": 13,
    "inventory:read": 14,
    "inventory:write": 15,
    "returns:read": 16,
    "returns:write": 17,
    "payments:read": 18,
    "payments:write": 19,
    "security:read": 20,
    "security:write": 21,
    "analytics:read": 22,
    config_write: 23,
  }
  return restrictionValueMap[restriction] ?? null
}
/** Obtient la valeur de restriction (code de restriction) pour une restriction donnée. */
/** Returns the restriction code string value for a given restriction. */
export function getRestrictionValue(restriction: Restriction): Restriction {
  return restriction
}

/** Obtient les permissions effective pour un rôle côté client.
 * Prend en compte la matrix des permissions et les overrides.
 */
/**
 * Retourne les permissions effective pour un rôle côté client.
 * Prend en compte la matrix des permissions et les overrides.
 */
export function getClientPermissions(role: Role): PermissionCode[] {
  // No role-specific permission matrix is defined in this module.
  void role
  return []
}

/**
 * Retourne les restrictions effective pour un rôle côté client.
 * Prend en compte la matrix des restrictions et les overrides.
 */
export function getClientRestrictions(role: Role): Restriction[] {
  // No role-specific restriction matrix is defined in this module.
  void role
  return []
}
/** Obtient la session utilisateur pour un rôle. */
/** Returns the user session for a given role. */
export function getSessionWithUser(role: Role): Record<string, unknown> {
  return { role, timestamp: Date.now() }
}

/** Vérifie si un rôle a toutes les permissions spécifiées. */
/** Checks if a role has all the specified permissions. */
export function hasAllPermissions(role: Role, permissions: PermissionCode[]): boolean {
  const rolePermissions = getClientPermissions(role)
  return permissions.every((permission) => rolePermissions.includes(permission))
}

/** Vérifie si un rôle a au moins une des permissions spécifiées. */
/** Vérifie si un rôle a au moins une des permissions spécifiées. */
/** Checks if a role has at least one of the specified permissions. */
/** Vérifie si une restriction est activée pour un rôle. */
/** Checks if a restriction is enabled for a given role. */
export function isRestrictionEnabled(role: Role, restriction: Restriction): boolean {
  const restrictions = getClientRestrictions(role)
  return restrictions.includes(restriction)
}

/** Obtient la valeur numérique d'une restriction. */
/** Vérifie si un rôle a une permission spécifiée. */
/** Checks if a role has a specified permission. */
export function hasPermission(role: Role, permission: PermissionCode): boolean {
  const rolePermissions = getClientPermissions(role)
  return rolePermissions.includes(permission)
}

/** Obtient les permissions effective pour un rôle côté client.
 * Prend en compte la matrix des permissions et les overrides.
 */
export function hasAnyPermission(role: Role, permissions: PermissionCode[]): boolean {
  const rolePermissions = getClientPermissions(role)
  return permissions.some((permission) => rolePermissions.includes(permission))
}

/** Vérifie si une restriction est activée. */
/** Checks if a restriction is enabled for a given role. */


// Module server-side uniquement. Fournit des fonctions utilitaires
// pour la gestion des rôles et de l'utilisateur courant.
// Utilise Clerk pour l'authentification et les claims.
// "use server";


/**
 * Récupère l'utilisateur actuel depuis Clerk avec son niveau de rôle.
 * Utilise les claims personnalisés Clerk pour extraire roleLevel.
 * @returns Objet contenant l'ID utilisateur et son niveau de rôle, ou null
 */
export async function getCurrentUserWithRole() {
  try {
    const clerkUser = await currentUser();

    if (clerkUser && clerkUser.id) {
      // In Clerk v7, custom metadata is accessed via publicMetadata or privateMetadata
      // sessionClaims may not exist directly on the User type
      const level =
        ((clerkUser.publicMetadata as { custom?: { roleLevel?: number } })?.custom?.roleLevel ??
          (clerkUser.privateMetadata as { custom?: { roleLevel?: number } })?.custom?.roleLevel) ??
        7 // DEFAULT: USER level (7)
      ;
      return {
        user: {
          id: clerkUser.id,
          level: level,
        },
      };
    }
  } catch (error) {
    console.error("[rbac] Erreur:", error);
  }
  return null;
}
