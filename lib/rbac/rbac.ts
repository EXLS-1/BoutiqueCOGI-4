/**
 * @file lib/rbac/rbac.ts
 * @description Définition canonique des rôles, niveaux et hiérarchie RBAC.
 * Source de vérité : contract.prisma → native_enum Role
 *
 * Hiérarchie (ordre croissant = moins de privilèges) :
 *   1 SUPER_ADMIN → 2 ADMIN → 3 MANAGER → 4 SUPERVISOR
 *   → 5 TEAM_LEADER → 6 AGENT → 7 USER → 8 GUEST
 */

// ─────────────────────────────────────────────────────────────
// TYPES  (miroir exact de native_enum Role dans contract.prisma)
// ─────────────────────────────────────────────────────────────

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
