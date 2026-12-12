"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/prisma/db";
import {
  ROLES,
  ROLE_META,
  getAllRolesSorted,
  isUniqueRole,
  type Role,
} from "@/lib/rbac/rbac";
import {
  PERMISSIONS,
  PERMISSION_MATRIX,
  RESTRICTION_MATRIX,
  hasPermission,
  type RestrictionCode,
} from "@/lib/rbac/rbac-permissions";
import {
  ensureActorPermission,
  ensureCanAssignTargetRole,
  ensureCanManageTargetRole,
  requireAdminRoleActor,
} from "@/lib/rbac/server-auth";
import { assertAdminPinForAction } from "@/lib/pin/admin-pin";
import {
  MANAGED_ROLES_2_TO_6,
  isManagedRole2To6,
  type ActionResult,
  type AdminActorDTO,
} from "@/components/admin/admin-role/types";

const managedRoleEnum = z.enum(MANAGED_ROLES_2_TO_6);
const assignableOrRevokeRoleEnum = z.enum([
  ...MANAGED_ROLES_2_TO_6,
  "USER",
]);

function formatError(err: unknown): string {
  if (err instanceof z.ZodError) {
    return err.issues[0]?.message ?? "Données invalides.";
  }
  if (err instanceof Error) return err.message;
  return "Erreur interne inattendue.";
}

async function writeRbacAuditLog(
  auditClient: typeof db.orm.public.AuditLog,
  params: {
  actor: AdminActorDTO;
  action: string;
  targetId?: string | null;
  targetType: string;
  severity?: "INFO" | "WARNING" | "CRITICAL";
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  reason?: string | null;
  },
): Promise<void> {
  await auditClient.create({
    userId: params.actor.id,
    roleLevel: params.actor.level,
    action: params.action,
    targetId: params.targetId ?? null,
    targetType: params.targetType,
    actorName: params.actor.name ?? params.actor.username ?? params.actor.email,
    actorEmail: params.actor.email,
    severity: params.severity ?? "INFO",
    entity: "RBAC",
    entityType: params.targetType,
    entityId: params.targetId ?? null,
    oldValue: params.oldValue ? JSON.stringify(params.oldValue) : null,
    newValue: params.newValue ? JSON.stringify(params.newValue) : null,
    metadata: {
      actorRole: params.actor.role,
      source: "app/admin/role",
    },
    reason: params.reason ?? null,
    status: "SUCCESS",
  });
}

/**
 * Initialise ou resynchronise les tables RoleConfig, Permission et RolePermission
 * à partir du contrat RBAC (`lib/rbac/rbac.ts` & `lib/rbac/rbac-permissions.ts`).
 * Réservé exclusivement au SUPER_ADMIN.
 */
export async function initializeRbacFromContractAction(input: {
  stepUpPin: string;
}): Promise<ActionResult> {
  try {
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_config_write");
    const stepUpPin = z.string().max(64).parse(input.stepUpPin);
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const sortedRoles = getAllRolesSorted();
      const roleConfigIdByRole = new Map<Role, string>();

      // 1. Créer / mettre à jour RoleConfig pour les 8 rôles du contrat
      let previousId: string | null = null;
      for (const role of sortedRoles) {
        const meta = ROLE_META[role];
        const existing = await tx.orm.public.RoleConfig.where({ role }).first();

        if (existing) {
          roleConfigIdByRole.set(role, existing.id);
          previousId = existing.id;
          continue;
        }

        const created: { id: string } = await tx.orm.public.RoleConfig.create({
          role,
          level: meta.level,
          parentId: previousId,
          description: meta.description,
          permissions: PERMISSION_MATRIX[role],
          restrictions: RESTRICTION_MATRIX[role],
          isSystem: role === ROLES.SUPER_ADMIN || role === ROLES.ADMIN,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        });
        roleConfigIdByRole.set(role, created.id);
        previousId = created.id;
      }

      // 2. Créer les permissions manquantes du catalogue
      const permissionIdByCode = new Map<string, string>();
      const existingPerms = await tx.orm.public.Permission.all();
      for (const p of existingPerms) {
        permissionIdByCode.set(p.code, p.id);
      }

      for (const def of Object.values(PERMISSIONS)) {
        if (!permissionIdByCode.has(def.code)) {
          const created = await tx.orm.public.Permission.create({
            code: def.code,
            name: def.name,
            description: def.description,
            category: def.category,
            isDangerous: def.isDangerous,
          });
          permissionIdByCode.set(def.code, created.id);
        }
      }

      // 3. Synchroniser les RolePermission pour les rôles 2 à 6 si non encore peuplés
      const existingRolePerms = await tx.orm.public.RolePermission.all();
      const existingPairs = new Set(
        existingRolePerms.map((rp) => `${rp.roleconfigId}:${rp.permissionId}`),
      );

      for (const role of sortedRoles) {
        const roleConfigId = roleConfigIdByRole.get(role);
        if (!roleConfigId) continue;

        const matrix = PERMISSION_MATRIX[role];
        for (const [code, granted] of Object.entries(matrix)) {
          if (!granted) continue;
          const permissionId = permissionIdByCode.get(code);
          if (!permissionId) continue;
          const pairKey = `${roleConfigId}:${permissionId}`;
          if (!existingPairs.has(pairKey)) {
            await tx.orm.public.RolePermission.create({
              roleconfigId: roleConfigId,
              permissionId,
            });
            existingPairs.add(pairKey);
          }
        }
      }

      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_INITIALIZED_FROM_CONTRACT",
        targetType: "RoleConfig",
        severity: "INFO",
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: "Configurations, permissions et liaisons initialisées depuis le contrat.",
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

// ───────────────────────────────────────────────────────────────────────────
// 1. ATTRIBUTION, VALIDATION & BLOCAGE DE RÔLES (role-assignment.tsx)
// ───────────────────────────────────────────────────────────────────────────

const assignRoleSchema = z.object({
  targetUserId: z.string().uuid("Identifiant utilisateur invalide."),
  targetRole: assignableOrRevokeRoleEnum,
  reason: z.string().trim().max(300).optional(),
  stepUpPin: z.string().max(64),
});

/**
 * Attribue ou modifie le rôle d'un compte spécifique (rôles 2 à 6, ou révocation vers USER).
 * Exclusivement réservé au SUPER_ADMIN.
 */
export async function assignRoleAction(
  input: z.infer<typeof assignRoleSchema>,
): Promise<ActionResult> {
  try {
    const parsed = assignRoleSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_assign");
    ensureCanAssignTargetRole(actor, parsed.targetRole);
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    if (parsed.targetUserId === actor.id) {
      throw new Error("Vous ne pouvez pas modifier votre propre rôle SUPER_ADMIN ici.");
    }

    await db.transaction(async (tx) => {
      const targetUser = await tx.orm.public.User.where({
        id: parsed.targetUserId,
      }).first();

      if (!targetUser) {
        throw new Error("Compte cible introuvable.");
      }

      if (targetUser.role === ROLES.SUPER_ADMIN) {
        throw new Error("Le compte SUPER_ADMIN ne peut pas être rétrogradé.");
      }

      // Vérification de cardinalité unique (ex: ADMIN = 1 seul compte actif)
      if (isUniqueRole(parsed.targetRole)) {
        const existingUniqueHolders = await tx.orm.public.User.where({
          role: parsed.targetRole,
        }).all();
        const conflict = existingUniqueHolders.find(
          (u) => u.id !== targetUser.id && u.status === "ACTIVE",
        );
        if (conflict) {
          throw new Error(
            `Le rôle ${parsed.targetRole} est unique et déjà attribué à ${conflict.email}.`,
          );
        }
      }

      // S'assurer que RoleConfig existe pour targetRole
      let roleConfig = await tx.orm.public.RoleConfig.where({
        role: parsed.targetRole,
      }).first();

      if (!roleConfig) {
        const meta = ROLE_META[parsed.targetRole];
        roleConfig = await tx.orm.public.RoleConfig.create({
          role: parsed.targetRole,
          level: meta.level,
          description: meta.description,
          permissions: PERMISSION_MATRIX[parsed.targetRole],
          restrictions: RESTRICTION_MATRIX[parsed.targetRole],
          isSystem: parsed.targetRole === ROLES.ADMIN,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        });
      }

      const now = new Date();
      await tx.orm.public.User.where({ id: targetUser.id }).update({
        role: parsed.targetRole,
      });

      const existingAssignment = await tx.orm.public.RoleAssignment.where({
        userId: targetUser.id,
      }).first();

      if (existingAssignment) {
        await tx.orm.public.RoleAssignment.where({
          id: existingAssignment.id,
        }).update({
          roleId: roleConfig.id,
          isBlocked: false,
          blockedReason: null,
          blockedAt: null,
          blockedUntil: null,
          assignedBy: actor.id,
          assignedAt: now,
          lastVerifiedAt: now,
        });
      } else {
        await tx.orm.public.RoleAssignment.create({
          userId: targetUser.id,
          roleId: roleConfig.id,
          isBlocked: false,
          assignedBy: actor.id,
          assignedAt: now,
          lastVerifiedAt: now,
        });
      }
      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_ASSIGNED",
        targetId: parsed.targetUserId,
        targetType: "RoleAssignment",
        severity: "WARNING",
        newValue: { targetRole: parsed.targetRole },
        reason: parsed.reason,
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `Rôle ${parsed.targetRole} attribué et validé avec succès.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

const verifyRoleSchema = z.object({
  targetUserId: z.string().uuid("Identifiant utilisateur invalide."),
  stepUpPin: z.string().max(64),
});

/**
 * Valide / resynchronise l'attribution de rôle d'un compte (2–6) et met à jour `lastVerifiedAt`.
 * Exclusivement réservé au SUPER_ADMIN.
 */
export async function verifyRoleAssignmentAction(
  input: z.infer<typeof verifyRoleSchema>,
): Promise<ActionResult> {
  try {
    const parsed = verifyRoleSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_assign");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const targetUser = await tx.orm.public.User.where({
        id: parsed.targetUserId,
      }).first();
      if (!targetUser) {
        throw new Error("Compte cible introuvable.");
      }
      if (!isManagedRole2To6(targetUser.role as Role)) {
        throw new Error("Seuls les comptes des rôles 2 à 6 peuvent être validés ici.");
      }

      let roleConfig = await tx.orm.public.RoleConfig.where({
        role: targetUser.role,
      }).first();
      if (!roleConfig) {
        const meta = ROLE_META[targetUser.role as Role];
        roleConfig = await tx.orm.public.RoleConfig.create({
          role: targetUser.role,
          level: meta.level,
          description: meta.description,
          permissions: PERMISSION_MATRIX[targetUser.role as Role],
          restrictions: RESTRICTION_MATRIX[targetUser.role as Role],
          isSystem: targetUser.role === ROLES.ADMIN,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        });
      }

      const now = new Date();
      const existing = await tx.orm.public.RoleAssignment.where({
        userId: targetUser.id,
      }).first();

      if (existing) {
        await tx.orm.public.RoleAssignment.where({ id: existing.id }).update({
          roleId: roleConfig.id,
          lastVerifiedAt: now,
        });
      } else {
        await tx.orm.public.RoleAssignment.create({
          userId: targetUser.id,
          roleId: roleConfig.id,
          assignedBy: actor.id,
          assignedAt: now,
          lastVerifiedAt: now,
        });
      }
      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_VERIFIED",
        targetId: parsed.targetUserId,
        targetType: "RoleAssignment",
        severity: "INFO",
      });
    });

    revalidatePath("/admin/role");
    return { ok: true, message: "Attribution de rôle validée." };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

const blockAssignmentSchema = z.object({
  targetUserId: z.string().uuid("Identifiant utilisateur invalide."),
  reason: z.string().trim().min(3, "Veuillez indiquer une raison (3 caractères min).").max(500),
  blockedUntil: z.string().optional().nullable(),
  stepUpPin: z.string().max(64),
});

/**
 * Bloque l'attribution de rôle d'un compte spécifique (roles 2–6 pour SUPER_ADMIN, 3–6 pour ADMIN).
 */
export async function blockRoleAssignmentAction(
  input: z.infer<typeof blockAssignmentSchema>,
): Promise<ActionResult> {
  try {
    const parsed = blockAssignmentSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_block");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    if (parsed.targetUserId === actor.id) {
      throw new Error("Vous ne pouvez pas bloquer votre propre attribution de rôle.");
    }

    const blockedUntilDate =
      parsed.blockedUntil && parsed.blockedUntil.trim().length > 0
        ? new Date(parsed.blockedUntil)
        : null;
    if (blockedUntilDate && Number.isNaN(blockedUntilDate.getTime())) {
      throw new Error("Date de fin de blocage invalide.");
    }

    await db.transaction(async (tx) => {
      const targetUser = await tx.orm.public.User.where({
        id: parsed.targetUserId,
      }).first();
      if (!targetUser) {
        throw new Error("Compte introuvable.");
      }

      const targetRole = targetUser.role as Role;
      if (!isManagedRole2To6(targetRole)) {
        throw new Error("Ce compte n'appartient pas aux rôles 2 à 6.");
      }
      ensureCanManageTargetRole(actor, targetRole);

      const now = new Date();
      let existing = await tx.orm.public.RoleAssignment.where({
        userId: targetUser.id,
      }).first();

      if (!existing) {
        let rc = await tx.orm.public.RoleConfig.where({ role: targetRole }).first();
        if (!rc) {
          const meta = ROLE_META[targetRole];
          rc = await tx.orm.public.RoleConfig.create({
            role: targetRole,
            level: meta.level,
            description: meta.description,
            permissions: PERMISSION_MATRIX[targetRole],
            restrictions: RESTRICTION_MATRIX[targetRole],
            isSystem: targetRole === ROLES.ADMIN,
            isActive: true,
            createdBy: actor.id,
            updatedBy: actor.id,
          });
        }
        existing = await tx.orm.public.RoleAssignment.create({
          userId: targetUser.id,
          roleId: rc.id,
          isBlocked: true,
          blockedReason: parsed.reason,
          blockedAt: now,
          blockedUntil: blockedUntilDate,
          assignedBy: actor.id,
          assignedAt: now,
          lastVerifiedAt: now,
        });
      } else {
        await tx.orm.public.RoleAssignment.where({ id: existing.id }).update({
          isBlocked: true,
          blockedReason: parsed.reason,
          blockedAt: now,
          blockedUntil: blockedUntilDate,
        });
      }
      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ASSIGNMENT_BLOCKED",
        targetId: parsed.targetUserId,
        targetType: "RoleAssignment",
        severity: "WARNING",
        reason: parsed.reason,
        newValue: { isBlocked: true, blockedUntil: parsed.blockedUntil ?? null },
      });
    });

    revalidatePath("/admin/role");
    return { ok: true, message: "Rôle bloqué sur le compte cible." };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

const unblockAssignmentSchema = z.object({
  targetUserId: z.string().uuid("Identifiant utilisateur invalide."),
  reason: z.string().trim().max(500).optional(),
  stepUpPin: z.string().max(64),
});

/**
 * Débloque l'attribution de rôle d'un compte spécifique.
 */
export async function unblockRoleAssignmentAction(
  input: z.infer<typeof unblockAssignmentSchema>,
): Promise<ActionResult> {
  try {
    const parsed = unblockAssignmentSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_block");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const targetUser = await tx.orm.public.User.where({
        id: parsed.targetUserId,
      }).first();
      if (!targetUser) {
        throw new Error("Compte introuvable.");
      }

      const targetRole = targetUser.role as Role;
      if (!isManagedRole2To6(targetRole)) {
        throw new Error("Ce compte n'appartient pas aux rôles 2 à 6.");
      }
      ensureCanManageTargetRole(actor, targetRole);

      const existing = await tx.orm.public.RoleAssignment.where({
        userId: targetUser.id,
      }).first();
      if (!existing) {
        throw new Error("Aucune attribution enregistrée à débloquer.");
      }

      await tx.orm.public.RoleAssignment.where({ id: existing.id }).update({
        isBlocked: false,
        blockedReason: null,
        blockedAt: null,
        blockedUntil: null,
        lastVerifiedAt: new Date(),
      });
      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ASSIGNMENT_UNBLOCKED",
        targetId: parsed.targetUserId,
        targetType: "RoleAssignment",
        severity: "INFO",
        reason: parsed.reason,
        newValue: { isBlocked: false },
      });
    });

    revalidatePath("/admin/role");
    return { ok: true, message: "Rôle débloqué pour ce compte." };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

// ───────────────────────────────────────────────────────────────────────────
// 2. GESTION DE VISIBILITÉ D'ACTIVITÉ RoleConfig (role-config.tsx)
// ───────────────────────────────────────────────────────────────────────────

const roleConfigFlagSchema = z.object({
  role: managedRoleEnum,
  value: z.boolean(),
  stepUpPin: z.string().max(64),
});

async function ensurePersistedRoleConfig(
  client: Pick<typeof db, "orm">,
  role: z.infer<typeof managedRoleEnum>,
  actorId: string,
) {
  const existing = await client.orm.public.RoleConfig.where({ role }).first();
  if (existing) return existing;

  const meta = ROLE_META[role];
  return client.orm.public.RoleConfig.create({
    role,
    level: meta.level,
    description: meta.description,
    permissions: PERMISSION_MATRIX[role],
    restrictions: RESTRICTION_MATRIX[role],
    isSystem: role === ROLES.ADMIN,
    isActive: true,
    createdBy: actorId,
    updatedBy: actorId,
  });
}

/**
 * Active ou désactive `isSystem` sur un RoleConfig (2 à 6).
 * Exclusivement réservé au SUPER_ADMIN.
 */
export async function toggleRoleSystemAction(
  input: z.infer<typeof roleConfigFlagSchema>,
): Promise<ActionResult> {
  try {
    const parsed = roleConfigFlagSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_config_write");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const rc = await ensurePersistedRoleConfig(tx, parsed.role, actor.id);
      await tx.orm.public.RoleConfig.where({ id: rc.id }).update({
        isSystem: parsed.value,
        updatedBy: actor.id,
      });

      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_CONFIG_SYSTEM_UPDATED",
        targetId: rc.id,
        targetType: "RoleConfig",
        severity: "WARNING",
        oldValue: { isSystem: rc.isSystem },
        newValue: { isSystem: parsed.value, role: parsed.role },
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `Indicateur système ${parsed.value ? "activé" : "désactivé"} pour ${parsed.role}.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

/**
 * Active ou désactive la visibilité d'activité `isActive` d'un RoleConfig.
 * SUPER_ADMIN pour rôles 2–6 ; ADMIN uniquement pour rôles 3–6.
 */
export async function toggleRoleActiveAction(
  input: z.infer<typeof roleConfigFlagSchema>,
): Promise<ActionResult> {
  try {
    const parsed = roleConfigFlagSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureCanManageTargetRole(actor, parsed.role);
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const rc = await ensurePersistedRoleConfig(tx, parsed.role, actor.id);
      await tx.orm.public.RoleConfig.where({ id: rc.id }).update({
        isActive: parsed.value,
        updatedBy: actor.id,
      });

      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_CONFIG_ACTIVE_UPDATED",
        targetId: rc.id,
        targetType: "RoleConfig",
        severity: "WARNING",
        oldValue: { isActive: rc.isActive },
        newValue: { isActive: parsed.value, role: parsed.role },
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `Rôle ${parsed.role} ${parsed.value ? "activé" : "désactivé"}.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

const roleConfigBlockSchema = z.object({
  role: managedRoleEnum,
  reason: z.string().trim().min(3, "Veuillez saisir un motif (3 caractères min).").max(500),
  stepUpPin: z.string().max(64),
});

/**
 * Enregistre un blocage traçable (`blockedAt`, `blockedBy`, `blockedReason`, `isActive=false`)
 * sur un rôle (2–6 pour SUPER_ADMIN, 3–6 pour ADMIN).
 */
export async function blockRoleConfigAction(
  input: z.infer<typeof roleConfigBlockSchema>,
): Promise<ActionResult> {
  try {
    const parsed = roleConfigBlockSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureCanManageTargetRole(actor, parsed.role);
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const rc = await ensurePersistedRoleConfig(tx, parsed.role, actor.id);
      const now = new Date();
      await tx.orm.public.RoleConfig.where({ id: rc.id }).update({
        isActive: false,
        blockedAt: now,
        blockedBy: actor.id,
        blockedReason: parsed.reason,
        updatedBy: actor.id,
      });

      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_CONFIG_BLOCKED",
        targetId: rc.id,
        targetType: "RoleConfig",
        severity: "CRITICAL",
        reason: parsed.reason,
        newValue: { role: parsed.role, isActive: false },
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `Rôle ${parsed.role} bloqué avec traçabilité enregistrée.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

/**
 * Enregistre un déblocage traçable (`unblockedAt`, `unblockedBy`, `unblockedReason`, `isActive=true`).
 */
export async function unblockRoleConfigAction(
  input: z.infer<typeof roleConfigBlockSchema>,
): Promise<ActionResult> {
  try {
    const parsed = roleConfigBlockSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureCanManageTargetRole(actor, parsed.role);
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const rc = await ensurePersistedRoleConfig(tx, parsed.role, actor.id);
      const now = new Date();
      await tx.orm.public.RoleConfig.where({ id: rc.id }).update({
        isActive: true,
        unblockedAt: now,
        unblockedBy: actor.id,
        unblockedReason: parsed.reason,
        updatedBy: actor.id,
      });

      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_CONFIG_UNBLOCKED",
        targetId: rc.id,
        targetType: "RoleConfig",
        severity: "INFO",
        reason: parsed.reason,
        newValue: { role: parsed.role, isActive: true },
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `Rôle ${parsed.role} débloqué avec succès.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

// ───────────────────────────────────────────────────────────────────────────
// 3. GESTION GÉNÉRALE DES PERMISSIONS & RESTRICTIONS (role-permission.tsx)
// ───────────────────────────────────────────────────────────────────────────

const toggleRolePermissionSchema = z.object({
  role: managedRoleEnum,
  permissionCode: z.string().min(2),
  enabled: z.boolean(),
  stepUpPin: z.string().max(64),
});

/**
 * Active/désactive une permission globale sur un rôle (2–6).
 * Synchronise la table de liaison `role_permission` ET le JSON `role_config.permissions`.
 * Exclusivement réservé au SUPER_ADMIN.
 */
export async function toggleRolePermissionAction(
  input: z.infer<typeof toggleRolePermissionSchema>,
): Promise<ActionResult> {
  try {
    const parsed = toggleRolePermissionSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_config_write");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    if (!(parsed.permissionCode in PERMISSIONS)) {
      throw new Error(`Permission inconnue : ${parsed.permissionCode}`);
    }

    await db.transaction(async (tx) => {
      let rc = await tx.orm.public.RoleConfig.where({ role: parsed.role }).first();
      if (!rc) {
        const meta = ROLE_META[parsed.role];
        rc = await tx.orm.public.RoleConfig.create({
          role: parsed.role,
          level: meta.level,
          description: meta.description,
          permissions: PERMISSION_MATRIX[parsed.role],
          restrictions: RESTRICTION_MATRIX[parsed.role],
          isSystem: parsed.role === ROLES.ADMIN,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        });
      }

      let perm = await tx.orm.public.Permission.where({
        code: parsed.permissionCode,
      }).first();
      if (!perm) {
        const def = PERMISSIONS[parsed.permissionCode];
        perm = await tx.orm.public.Permission.create({
          code: def.code,
          name: def.name,
          description: def.description,
          category: def.category,
          isDangerous: def.isDangerous,
        });
      }

      const existingLink = await tx.orm.public.RolePermission.where({
        roleconfigId: rc.id,
        permissionId: perm.id,
      }).first();

      if (parsed.enabled && !existingLink) {
        await tx.orm.public.RolePermission.create({
          roleconfigId: rc.id,
          permissionId: perm.id,
        });
      } else if (!parsed.enabled && existingLink) {
        await tx.orm.public.RolePermission.where({ id: existingLink.id }).delete();
      }

      const currentJson =
        rc.permissions && typeof rc.permissions === "object" && !Array.isArray(rc.permissions)
          ? (rc.permissions as Record<string, boolean>)
          : { ...PERMISSION_MATRIX[parsed.role] };

      const nextJson = {
        ...currentJson,
        [parsed.permissionCode]: parsed.enabled,
      };

      await tx.orm.public.RoleConfig.where({ id: rc.id }).update({
        permissions: nextJson,
        updatedBy: actor.id,
      });
      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_PERMISSION_TOGGLED",
        targetType: "RolePermission",
        severity: PERMISSIONS[parsed.permissionCode]?.isDangerous ? "WARNING" : "INFO",
        newValue: {
          role: parsed.role,
          permissionCode: parsed.permissionCode,
          enabled: parsed.enabled,
        },
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `${parsed.permissionCode} ${parsed.enabled ? "activée" : "désactivée"} pour ${parsed.role}.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

const toggleRoleRestrictionSchema = z.object({
  role: managedRoleEnum,
  restrictionCode: z.string().min(2),
  enabled: z.boolean(),
  stepUpPin: z.string().max(64),
});

/**
 * Active/désactive une restriction sur un rôle (2–6) dans `role_config.restrictions`.
 * Exclusivement réservé au SUPER_ADMIN.
 */
export async function toggleRoleRestrictionAction(
  input: z.infer<typeof toggleRoleRestrictionSchema>,
): Promise<ActionResult> {
  try {
    const parsed = toggleRoleRestrictionSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:role_config_write");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    const validCodes = Object.keys(RESTRICTION_MATRIX.SUPER_ADMIN);
    if (!validCodes.includes(parsed.restrictionCode)) {
      throw new Error(`Restriction inconnue : ${parsed.restrictionCode}`);
    }

    await db.transaction(async (tx) => {
      const rc = await ensurePersistedRoleConfig(tx, parsed.role, actor.id);
      const currentRestrictions =
        rc.restrictions && typeof rc.restrictions === "object" && !Array.isArray(rc.restrictions)
          ? (rc.restrictions as Record<string, boolean>)
          : { ...RESTRICTION_MATRIX[parsed.role] };

      const nextRestrictions = {
        ...currentRestrictions,
        [parsed.restrictionCode as RestrictionCode]: parsed.enabled,
      };

      await tx.orm.public.RoleConfig.where({ id: rc.id }).update({
        restrictions: nextRestrictions,
        updatedBy: actor.id,
      });

      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_ROLE_RESTRICTION_TOGGLED",
        targetId: rc.id,
        targetType: "RoleConfig",
        severity: "WARNING",
        newValue: {
          role: parsed.role,
          restrictionCode: parsed.restrictionCode,
          enabled: parsed.enabled,
        },
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `Restriction ${parsed.restrictionCode} ${parsed.enabled ? "activée" : "désactivée"} pour ${parsed.role}.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

const upsertOverrideSchema = z.object({
  targetUserId: z.string().uuid("Identifiant utilisateur invalide."),
  permissionCode: z.string().min(2),
  isGranted: z.boolean(),
  expiresAt: z.string().optional().nullable(),
  stepUpPin: z.string().max(64),
});

/**
 * Crée ou met à jour une dérogation (`PermissionOverride`) sur l'attribution de rôle d'un compte (2–6).
 * - SUPER_ADMIN : sur rôles 2–6 pour toute permission.
 * - ADMIN : sur rôles 3–6 uniquement, et uniquement pour les permissions que ADMIN possède (anti-escalade).
 */
export async function upsertPermissionOverrideAction(
  input: z.infer<typeof upsertOverrideSchema>,
): Promise<ActionResult> {
  try {
    const parsed = upsertOverrideSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:permission_override");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    if (!(parsed.permissionCode in PERMISSIONS)) {
      throw new Error(`Permission inconnue : ${parsed.permissionCode}`);
    }

    if (
      actor.role === ROLES.ADMIN &&
      parsed.isGranted &&
      !hasPermission(ROLES.ADMIN, parsed.permissionCode)
    ) {
      throw new Error(
        `Escalade interdite : ADMIN ne peut pas accorder la permission "${parsed.permissionCode}".`,
      );
    }

    const expiresAtDate =
      parsed.expiresAt && parsed.expiresAt.trim().length > 0
        ? new Date(parsed.expiresAt)
        : null;
    if (expiresAtDate && Number.isNaN(expiresAtDate.getTime())) {
      throw new Error("Date d'expiration invalide.");
    }

    await db.transaction(async (tx) => {
      const targetUser = await tx.orm.public.User.where({
        id: parsed.targetUserId,
      }).first();
      if (!targetUser) {
        throw new Error("Compte cible introuvable.");
      }

      const targetRole = targetUser.role as Role;
      if (!isManagedRole2To6(targetRole)) {
        throw new Error("Seuls les comptes des rôles 2 à 6 supportent une dérogation ici.");
      }
      ensureCanManageTargetRole(actor, targetRole);

      let roleAssignment = await tx.orm.public.RoleAssignment.where({
        userId: targetUser.id,
      }).first();

      if (!roleAssignment) {
        let rc = await tx.orm.public.RoleConfig.where({ role: targetRole }).first();
        if (!rc) {
          const meta = ROLE_META[targetRole];
          rc = await tx.orm.public.RoleConfig.create({
            role: targetRole,
            level: meta.level,
            description: meta.description,
            permissions: PERMISSION_MATRIX[targetRole],
            restrictions: RESTRICTION_MATRIX[targetRole],
            isSystem: targetRole === ROLES.ADMIN,
            isActive: true,
            createdBy: actor.id,
            updatedBy: actor.id,
          });
        }
        const now = new Date();
        roleAssignment = await tx.orm.public.RoleAssignment.create({
          userId: targetUser.id,
          roleId: rc.id,
          assignedBy: actor.id,
          assignedAt: now,
          lastVerifiedAt: now,
        });
      }

      let perm = await tx.orm.public.Permission.where({
        code: parsed.permissionCode,
      }).first();
      if (!perm) {
        const def = PERMISSIONS[parsed.permissionCode];
        perm = await tx.orm.public.Permission.create({
          code: def.code,
          name: def.name,
          description: def.description,
          category: def.category,
          isDangerous: def.isDangerous,
        });
      }

      const existingOverride = await tx.orm.public.PermissionOverride.where({
        roleAssignmentId: roleAssignment.id,
        permissionId: perm.id,
      }).first();

      const now = new Date();
      if (existingOverride) {
        await tx.orm.public.PermissionOverride.where({
          id: existingOverride.id,
        }).update({
          isGranted: parsed.isGranted,
          grantedBy: actor.id,
          grantedAt: now,
          expiresAt: expiresAtDate,
        });
      } else {
        await tx.orm.public.PermissionOverride.create({
          roleAssignmentId: roleAssignment.id,
          permissionId: perm.id,
          isGranted: parsed.isGranted,
          grantedBy: actor.id,
          grantedAt: now,
          expiresAt: expiresAtDate,
        });
      }
      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_PERMISSION_OVERRIDE_UPSERTED",
        targetId: parsed.targetUserId,
        targetType: "PermissionOverride",
        severity: "WARNING",
        newValue: {
          permissionCode: parsed.permissionCode,
          isGranted: parsed.isGranted,
          expiresAt: parsed.expiresAt ?? null,
        },
      });
    });

    revalidatePath("/admin/role");
    return {
      ok: true,
      message: `Dérogation ${parsed.isGranted ? "accordée" : "refusée"} enregistrée.`,
    };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

const revokeOverrideSchema = z.object({
  overrideId: z.string().uuid("Identifiant de dérogation invalide."),
  stepUpPin: z.string().max(64),
});

/**
 * Supprime une dérogation (`PermissionOverride`) existante.
 */
export async function revokePermissionOverrideAction(
  input: z.infer<typeof revokeOverrideSchema>,
): Promise<ActionResult> {
  try {
    const parsed = revokeOverrideSchema.parse(input);
    const actor = await requireAdminRoleActor();
    ensureActorPermission(actor, "rbac:permission_override");
    await assertAdminPinForAction(
      actor.id,
      actor.level,
      parsed.stepUpPin,
      "rbac:mutate",
    );

    await db.transaction(async (tx) => {
      const existing = await tx.orm.public.PermissionOverride.where({
        id: parsed.overrideId,
      })
        .include("roleAssignment", (ra) => ra.include("user").include("roleConfig"))
        .first();

      if (!existing) {
        throw new Error("Dérogation introuvable.");
      }

      const targetRole = (existing.roleAssignment?.roleConfig?.role ??
        existing.roleAssignment?.user?.role) as Role | undefined;

      if (targetRole) {
        ensureCanManageTargetRole(actor, targetRole);
      }

      await tx.orm.public.PermissionOverride.where({ id: existing.id }).delete();

      await writeRbacAuditLog(tx.orm.public.AuditLog, {
        actor,
        action: "RBAC_PERMISSION_OVERRIDE_REVOKED",
        targetId: existing.id,
        targetType: "PermissionOverride",
        severity: "INFO",
      });
    });

    revalidatePath("/admin/role");
    return { ok: true, message: "Dérogation révoquée." };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}
