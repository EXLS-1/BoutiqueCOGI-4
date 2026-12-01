import type { Role } from "@/lib/rbac/rbac";
import type { PermissionCode, RestrictionCode } from "@/lib/rbac/rbac-permissions";

/**
 * Rôles gérés dans l'espace d'administration RBAC : niveaux 2 à 6 uniquement.
 * SUPER_ADMIN (1) est l'autorité suprême ; USER (7) et GUEST (8) sont hors périmètre staff.
 */
export const MANAGED_ROLES_2_TO_6 = [
  "ADMIN",
  "MANAGER",
  "SUPERVISOR",
  "TEAM_LEADER",
  "AGENT",
] as const;

export type ManagedRole = (typeof MANAGED_ROLES_2_TO_6)[number];

export function isManagedRole2To6(role: Role): role is ManagedRole {
  return (MANAGED_ROLES_2_TO_6 as readonly string[]).includes(role);
}

export type UserStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";

export type AdminActorRole = "SUPER_ADMIN" | "ADMIN";

export interface AdminActorDTO {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  role: AdminActorRole;
  level: 1 | 2;
}

export interface RoleAssignmentRowDTO {
  userId: string;
  email: string;
  username: string | null;
  name: string | null;
  image: string | null;
  userStatus: UserStatus;
  userRole: Role;
  assignmentId: string | null;
  roleConfigId: string | null;
  effectiveRole: Role;
  roleLevel: number;
  isBlocked: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  blockedUntil: string | null;
  assignedBy: string | null;
  assignedByLabel: string | null;
  assignedAt: string | null;
  lastVerifiedAt: string | null;
  overridesCount: number;
  /** true si l'assignation existe en base dans `role_assignment` */
  hasPersistedAssignment: boolean;
  /** true si `User.role` diverge de `RoleAssignment.roleConfig.role` */
  hasRoleDrift: boolean;
}

export interface RoleConfigLinkedAccountDTO {
  userId: string;
  email: string;
  name: string | null;
  username: string | null;
  userStatus: UserStatus;
  assignmentId: string | null;
  isBlocked: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  blockedUntil: string | null;
  assignedAt: string | null;
  lastVerifiedAt: string | null;
}

export interface RoleConfigRowDTO {
  id: string;
  role: ManagedRole;
  level: number;
  parentId: string | null;
  parentRole: Role | null;
  description: string;
  permissions: Record<string, boolean>;
  restrictions: Record<string, boolean>;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string | null;
  createdByLabel: string | null;
  updatedBy: string | null;
  updatedByLabel: string | null;
  blockedAt: string | null;
  blockedReason: string | null;
  blockedBy: string | null;
  blockedByLabel: string | null;
  unblockedAt: string | null;
  unblockedBy: string | null;
  unblockedByLabel: string | null;
  unblockedReason: string | null;
  /** true si la ligne existe en base dans `role_config` */
  isPersisted: boolean;
  linkedAccounts: RoleConfigLinkedAccountDTO[];
}

export interface PermissionCatalogRowDTO {
  id: string;
  code: PermissionCode;
  name: string;
  description: string | null;
  category: string;
  isDangerous: boolean;
  isPersisted: boolean;
}

export interface RolePermissionEntryDTO {
  roleConfigId: string;
  role: ManagedRole;
  level: number;
  isPersisted: boolean;
  /** Codes actifs (fusion RolePermission + RoleConfig.permissions + PERMISSION_MATRIX par défaut) */
  grantedCodes: PermissionCode[];
  /** Restrictions actives (fusion RoleConfig.restrictions + RESTRICTION_MATRIX par défaut) */
  restrictions: Record<RestrictionCode, boolean>;
}

export interface PermissionOverrideRowDTO {
  id: string;
  roleAssignmentId: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  userRole: ManagedRole;
  permissionId: string;
  permissionCode: PermissionCode;
  permissionName: string;
  isDangerous: boolean;
  isGranted: boolean;
  grantedBy: string | null;
  grantedByLabel: string | null;
  grantedAt: string;
  expiresAt: string | null;
}

export interface AssignableAccountDTO {
  userId: string;
  email: string;
  name: string | null;
  username: string | null;
  currentRole: Role;
  status: UserStatus;
}

export interface RoleAdminWorkspaceData {
  actor: AdminActorDTO;
  isDbSeeded: boolean;
  dbError: string | null;
  assignments: RoleAssignmentRowDTO[];
  roleConfigs: RoleConfigRowDTO[];
  permissionsCatalog: PermissionCatalogRowDTO[];
  rolePermissions: RolePermissionEntryDTO[];
  overrides: PermissionOverrideRowDTO[];
  assignableAccounts: AssignableAccountDTO[];
}

export type ActionResult<T = undefined> =
  | { ok: true; message: string; data?: T }
  | { ok: false; error: string };
