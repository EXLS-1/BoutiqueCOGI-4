import "server-only";

import { db } from "@/prisma/db";
import { ROLE_LEVELS, ROLE_META, type Role } from "@/lib/rbac/rbac";
import {
  PERMISSIONS,
  PERMISSION_MATRIX,
  RESTRICTION_MATRIX,
  type PermissionCode,
  type RestrictionCode,
} from "@/lib/rbac/rbac-permissions";
import {
  MANAGED_ROLES_2_TO_6,
  isManagedRole2To6,
  type AdminActorDTO,
  type AssignableAccountDTO,
  type ManagedRole,
  type PermissionCatalogRowDTO,
  type PermissionOverrideRowDTO,
  type RoleAdminWorkspaceData,
  type RoleAssignmentRowDTO,
  type RoleConfigLinkedAccountDTO,
  type RoleConfigRowDTO,
  type RolePermissionEntryDTO,
} from "@/components/admin/admin-role/types";

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function toBooleanRecord(value: unknown): Record<string, boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const result: Record<string, boolean> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (typeof val === "boolean") {
      result[key] = val;
    }
  }
  return result;
}

function formatUserLabel(user: {
  name?: string | null;
  username?: string | null;
  email?: string | null;
  id?: string;
} | null | undefined): string | null {
  if (!user) return null;
  return user.name || user.username || user.email || user.id || null;
}

/**
 * Charge l'ensemble des données RBAC pour les rôles 2 à 6 depuis la base Prisma.
 * En cas d'absence de seed en base, complète proprement avec les définitions du contrat
 * (`lib/rbac/rbac.ts` & `lib/rbac/rbac-permissions.ts`) sans jamais masquer l'état réel DB.
 */
export async function loadRoleAdminWorkspaceData(
  actor: AdminActorDTO,
): Promise<RoleAdminWorkspaceData> {
  const managedRolesSet = new Set<string>(MANAGED_ROLES_2_TO_6);

  try {
    const [
      dbRoleConfigs,
      dbStaffUsers,
      dbAllCandidateUsers,
      dbAssignments,
      dbPermissions,
      dbRolePermissions,
      dbOverrides,
    ] = await Promise.all([
      db.orm.public.RoleConfig.orderBy((r) => r.level.asc()).all(),
      db.orm.public.User.where((u) =>
        u.role.in(["ADMIN", "MANAGER", "SUPERVISOR", "TEAM_LEADER", "AGENT"]),
      )
        .orderBy((u) => u.createdAt.desc())
        .all(),
      db.orm.public.User.where((u) =>
        u.role.in(["ADMIN", "MANAGER", "SUPERVISOR", "TEAM_LEADER", "AGENT", "USER"]),
      )
        .select("id", "email", "name", "username", "role", "status")
        .orderBy((u) => u.email.asc())
        .limit(250)
        .all(),
      db.orm.public.RoleAssignment.include("user")
        .include("roleConfig")
        .all(),
      db.orm.public.Permission.orderBy((p) => p.category.asc()).all(),
      db.orm.public.RolePermission.include("permission").all(),
      db.orm.public.PermissionOverride.include("permission").all(),
    ]);

    // Map globale des utilisateurs connus pour résoudre les labels (assignedBy, createdBy, etc.)
    const userById = new Map<
      string,
      { id: string; email: string; name: string | null; username: string | null; role: Role; status: "ACTIVE" | "SUSPENDED" | "ARCHIVED"; image: string | null }
    >();
    for (const u of dbStaffUsers) {
      userById.set(u.id, {
        id: u.id,
        email: u.email,
        name: u.name,
        username: u.username,
        role: u.role as Role,
        status: u.status,
        image: u.image,
      });
    }
    for (const u of dbAllCandidateUsers) {
      if (!userById.has(u.id)) {
        userById.set(u.id, {
          id: u.id,
          email: u.email,
          name: u.name,
          username: u.username,
          role: u.role as Role,
          status: u.status,
          image: null,
        });
      }
    }
    for (const a of dbAssignments) {
      if (a.user && !userById.has(a.user.id)) {
        userById.set(a.user.id, {
          id: a.user.id,
          email: a.user.email,
          name: a.user.name,
          username: a.user.username,
          role: a.user.role as Role,
          status: a.user.status,
          image: a.user.image,
        });
      }
    }

    const resolveActorLabel = (id: string | null | undefined): string | null => {
      if (!id) return null;
      const u = userById.get(id);
      return formatUserLabel(u) ?? `${id.slice(0, 8)}…`;
    };

    const roleConfigById = new Map(dbRoleConfigs.map((rc) => [rc.id, rc]));
    const roleConfigByRole = new Map(dbRoleConfigs.map((rc) => [rc.role, rc]));

    // Compter les overrides par roleAssignmentId
    const overrideCountByAssignment = new Map<string, number>();
    for (const ov of dbOverrides) {
      overrideCountByAssignment.set(
        ov.roleAssignmentId,
        (overrideCountByAssignment.get(ov.roleAssignmentId) ?? 0) + 1,
      );
    }

    // Construire la liste des comptes impliqués dans les rôles 2 à 6
    const assignmentByUserId = new Map(dbAssignments.map((a) => [a.userId, a]));
    const involvedUserIds = new Set<string>();

    for (const u of dbStaffUsers) {
      involvedUserIds.add(u.id);
    }
    for (const a of dbAssignments) {
      const assignedRole = a.roleConfig?.role as Role | undefined;
      if (
        (assignedRole && managedRolesSet.has(assignedRole)) ||
        (a.user && managedRolesSet.has(a.user.role))
      ) {
        involvedUserIds.add(a.userId);
      }
    }

    const assignments: RoleAssignmentRowDTO[] = [];
    for (const uid of involvedUserIds) {
      const user = userById.get(uid);
      const assignment = assignmentByUserId.get(uid);
      if (!user) continue;

      const assignedRole = (assignment?.roleConfig?.role ?? user.role) as Role;
      if (!isManagedRole2To6(assignedRole) && !isManagedRole2To6(user.role)) {
        continue;
      }

      const effectiveRole = isManagedRole2To6(assignedRole)
        ? assignedRole
        : user.role;

      assignments.push({
        userId: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        image: user.image,
        userStatus: user.status,
        userRole: user.role,
        assignmentId: assignment?.id ?? null,
        roleConfigId: assignment?.roleId ?? roleConfigByRole.get(effectiveRole)?.id ?? null,
        effectiveRole,
        roleLevel: ROLE_LEVELS[effectiveRole],
        isBlocked: assignment?.isBlocked ?? false,
        blockedReason: assignment?.blockedReason ?? null,
        blockedAt: toIso(assignment?.blockedAt),
        blockedUntil: toIso(assignment?.blockedUntil),
        assignedBy: assignment?.assignedBy ?? null,
        assignedByLabel: resolveActorLabel(assignment?.assignedBy),
        assignedAt: toIso(assignment?.assignedAt),
        lastVerifiedAt: toIso(assignment?.lastVerifiedAt),
        overridesCount: assignment ? (overrideCountByAssignment.get(assignment.id) ?? 0) : 0,
        hasPersistedAssignment: Boolean(assignment),
        hasRoleDrift: Boolean(assignment && assignment.roleConfig && assignment.roleConfig.role !== user.role),
      });
    }

    assignments.sort((a, b) => a.roleLevel - b.roleLevel || a.email.localeCompare(b.email));

    // Construire les comptes liés par rôle 2 à 6 pour RoleConfig
    const linkedAccountsByRole = new Map<ManagedRole, RoleConfigLinkedAccountDTO[]>();
    for (const r of MANAGED_ROLES_2_TO_6) {
      linkedAccountsByRole.set(r, []);
    }
    for (const row of assignments) {
      if (isManagedRole2To6(row.effectiveRole)) {
        linkedAccountsByRole.get(row.effectiveRole)?.push({
          userId: row.userId,
          email: row.email,
          name: row.name,
          username: row.username,
          userStatus: row.userStatus,
          assignmentId: row.assignmentId,
          isBlocked: row.isBlocked,
          blockedReason: row.blockedReason,
          blockedAt: row.blockedAt,
          blockedUntil: row.blockedUntil,
          assignedAt: row.assignedAt,
          lastVerifiedAt: row.lastVerifiedAt,
        });
      }
    }

    // Construire RoleConfigRowDTO pour chaque rôle 2 à 6 (depuis DB ou fallback contrat)
    const roleConfigs: RoleConfigRowDTO[] = MANAGED_ROLES_2_TO_6.map((roleName) => {
      const dbRc = roleConfigByRole.get(roleName);
      const parentRc = dbRc?.parentId ? roleConfigById.get(dbRc.parentId) : undefined;
      const meta = ROLE_META[roleName];
      const defaultPermissions = PERMISSION_MATRIX[roleName];
      const defaultRestrictions = RESTRICTION_MATRIX[roleName];

      const dbPermObj = dbRc ? toBooleanRecord(dbRc.permissions) : {};
      const dbRestObj = dbRc ? toBooleanRecord(dbRc.restrictions) : {};

      return {
        id: dbRc?.id ?? `virtual:${roleName}`,
        role: roleName,
        level: dbRc?.level ?? meta.level,
        parentId: dbRc?.parentId ?? null,
        parentRole: (parentRc?.role as Role | undefined) ?? null,
        description: dbRc?.description ?? meta.description,
        permissions:
          Object.keys(dbPermObj).length > 0 ? { ...defaultPermissions, ...dbPermObj } : { ...defaultPermissions },
        restrictions:
          Object.keys(dbRestObj).length > 0 ? { ...defaultRestrictions, ...dbRestObj } : { ...defaultRestrictions },
        isSystem: dbRc?.isSystem ?? false,
        isActive: dbRc?.isActive ?? true,
        createdAt: toIso(dbRc?.createdAt),
        updatedAt: toIso(dbRc?.updatedAt),
        createdBy: dbRc?.createdBy ?? null,
        createdByLabel: resolveActorLabel(dbRc?.createdBy),
        updatedBy: dbRc?.updatedBy ?? null,
        updatedByLabel: resolveActorLabel(dbRc?.updatedBy),
        blockedAt: toIso(dbRc?.blockedAt),
        blockedReason: dbRc?.blockedReason ?? null,
        blockedBy: dbRc?.blockedBy ?? null,
        blockedByLabel: resolveActorLabel(dbRc?.blockedBy),
        unblockedAt: toIso(dbRc?.unblockedAt),
        unblockedBy: dbRc?.unblockedBy ?? null,
        unblockedByLabel: resolveActorLabel(dbRc?.unblockedBy),
        unblockedReason: dbRc?.unblockedReason ?? null,
        isPersisted: Boolean(dbRc),
        linkedAccounts: linkedAccountsByRole.get(roleName) ?? [],
      };
    });

    // Catalogue des permissions : DB + fusion avec le contrat `PERMISSIONS`
    const dbPermissionByCode = new Map(dbPermissions.map((p) => [p.code, p]));
    const permissionsCatalog: PermissionCatalogRowDTO[] = [];
    const seenCodes = new Set<string>();

    for (const def of Object.values(PERMISSIONS)) {
      const dbPerm = dbPermissionByCode.get(def.code);
      seenCodes.add(def.code);
      permissionsCatalog.push({
        id: dbPerm?.id ?? `virtual:${def.code}`,
        code: def.code,
        name: dbPerm?.name ?? def.name,
        description: dbPerm?.description ?? def.description,
        category: dbPerm?.category ?? def.category,
        isDangerous: dbPerm?.isDangerous ?? def.isDangerous,
        isPersisted: Boolean(dbPerm),
      });
    }
    for (const dbPerm of dbPermissions) {
      if (!seenCodes.has(dbPerm.code)) {
        permissionsCatalog.push({
          id: dbPerm.id,
          code: dbPerm.code,
          name: dbPerm.name,
          description: dbPerm.description,
          category: dbPerm.category,
          isDangerous: dbPerm.isDangerous,
          isPersisted: true,
        });
      }
    }

    // Matrice RolePermission pour rôles 2 à 6
    const rolePermCodesByRoleConfigId = new Map<string, Set<PermissionCode>>();
    for (const rp of dbRolePermissions) {
      if (!rp.permission?.code) continue;
      let set = rolePermCodesByRoleConfigId.get(rp.roleconfigId);
      if (!set) {
        set = new Set<PermissionCode>();
        rolePermCodesByRoleConfigId.set(rp.roleconfigId, set);
      }
      set.add(rp.permission.code);
    }

    const rolePermissions: RolePermissionEntryDTO[] = roleConfigs.map((rc) => {
      const dbCodes = rc.isPersisted ? rolePermCodesByRoleConfigId.get(rc.id) : undefined;
      const grantedCodes: PermissionCode[] =
        dbCodes && dbCodes.size > 0
          ? Array.from(dbCodes)
          : Object.entries(rc.permissions)
              .filter(([, enabled]) => enabled)
              .map(([code]) => code);

      return {
        roleConfigId: rc.id,
        role: rc.role,
        level: rc.level,
        isPersisted: rc.isPersisted,
        grantedCodes,
        restrictions: rc.restrictions as Record<RestrictionCode, boolean>,
      };
    });

    // Dérogations par compte (PermissionOverride) pour les comptes des rôles 2 à 6
    const assignmentById = new Map(dbAssignments.map((a) => [a.id, a]));
    const overrides: PermissionOverrideRowDTO[] = [];

    for (const ov of dbOverrides) {
      const assignment = assignmentById.get(ov.roleAssignmentId);
      if (!assignment) continue;
      const user = assignment.user ?? userById.get(assignment.userId);
      const effectiveRole = (assignment.roleConfig?.role ?? user?.role) as Role | undefined;
      if (!effectiveRole || !isManagedRole2To6(effectiveRole) || !user) continue;

      const permDef = ov.permission ?? PERMISSIONS[ov.permissionId];
      overrides.push({
        id: ov.id,
        roleAssignmentId: ov.roleAssignmentId,
        userId: user.id,
        userEmail: user.email,
        userName: user.name,
        userRole: effectiveRole,
        permissionId: ov.permissionId,
        permissionCode: ov.permission?.code ?? ov.permissionId,
        permissionName: permDef?.name ?? ov.permissionId,
        isDangerous: ov.permission?.isDangerous ?? false,
        isGranted: ov.isGranted,
        grantedBy: ov.grantedBy,
        grantedByLabel: resolveActorLabel(ov.grantedBy),
        grantedAt: toIso(ov.grantedAt) ?? new Date().toISOString(),
        expiresAt: toIso(ov.expiresAt),
      });
    }

    overrides.sort((a, b) => b.grantedAt.localeCompare(a.grantedAt));

    const assignableAccounts: AssignableAccountDTO[] = dbAllCandidateUsers.map((u) => ({
      userId: u.id,
      email: u.email,
      name: u.name,
      username: u.username,
      currentRole: u.role as Role,
      status: u.status,
    }));

    const isDbSeeded = MANAGED_ROLES_2_TO_6.every((r) => roleConfigByRole.has(r));

    return {
      actor,
      isDbSeeded,
      dbError: null,
      assignments,
      roleConfigs,
      permissionsCatalog,
      rolePermissions,
      overrides,
      assignableAccounts,
    };
  } catch (err) {
    const dbError =
      err instanceof Error
        ? err.message
        : "Erreur lors du chargement des données RBAC.";

    // Fallback contrat-only afin de ne pas casser la page si les tables ne sont pas encore migrées
    const roleConfigs: RoleConfigRowDTO[] = MANAGED_ROLES_2_TO_6.map((roleName) => {
      const meta = ROLE_META[roleName];
      return {
        id: `virtual:${roleName}`,
        role: roleName,
        level: meta.level,
        parentId: null,
        parentRole: null,
        description: meta.description,
        permissions: { ...PERMISSION_MATRIX[roleName] },
        restrictions: { ...RESTRICTION_MATRIX[roleName] },
        isSystem: false,
        isActive: true,
        createdAt: null,
        updatedAt: null,
        createdBy: null,
        createdByLabel: null,
        updatedBy: null,
        updatedByLabel: null,
        blockedAt: null,
        blockedReason: null,
        blockedBy: null,
        blockedByLabel: null,
        unblockedAt: null,
        unblockedBy: null,
        unblockedByLabel: null,
        unblockedReason: null,
        isPersisted: false,
        linkedAccounts: [],
      };
    });

    const permissionsCatalog: PermissionCatalogRowDTO[] = Object.values(PERMISSIONS).map(
      (def) => ({
        id: `virtual:${def.code}`,
        code: def.code,
        name: def.name,
        description: def.description,
        category: def.category,
        isDangerous: def.isDangerous,
        isPersisted: false,
      }),
    );

    const rolePermissions: RolePermissionEntryDTO[] = roleConfigs.map((rc) => ({
      roleConfigId: rc.id,
      role: rc.role,
      level: rc.level,
      isPersisted: false,
      grantedCodes: Object.entries(rc.permissions)
        .filter(([, v]) => v)
        .map(([k]) => k),
      restrictions: rc.restrictions as Record<RestrictionCode, boolean>,
    }));

    return {
      actor,
      isDbSeeded: false,
      dbError,
      assignments: [],
      roleConfigs,
      permissionsCatalog,
      rolePermissions,
      overrides: [],
      assignableAccounts: [],
    };
  }
}
