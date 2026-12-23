import "server-only";

import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/prisma/db";
import { hasClerkSecondFactor, isClerkMfaEnabled } from "@/lib/auth/clerk-mfa";
import {
  ROLES,
  ROLE_LEVELS,
  canAssignRole,
  canManageRole,
  tryParseRole,
  type Role,
} from "@/lib/rbac/rbac";
import { hasPermission, type PermissionCode } from "@/lib/rbac/rbac-permissions";
import type { AdminActorDTO, AdminActorRole } from "@/components/admin/admin-role/types";

export type AdminAuthOutcome =
  | { status: "authorized"; actor: AdminActorDTO }
  | { status: "unauthenticated" }
  | { status: "mfa_required" }
  | { status: "forbidden"; reason: string; userEmail?: string; currentRole?: Role }
  | { status: "blocked"; reason: string }
  | { status: "db_error"; message: string };

/**
 * Résout et valide l'acteur administratif connecté (SUPER_ADMIN ou ADMIN uniquement).
 * Le contrat Prisma (`users`, `role_assignment`, `role_config`, `user_security`)
 * fait office d'unique source de vérité pour le rôle et le statut de blocage.
 */
export async function resolveAdminRoleActor(): Promise<AdminAuthOutcome> {
  await connection();
  const { userId: clerkUserId, sessionClaims } = await auth();
  if (!clerkUserId) {
    return { status: "unauthenticated" };
  }

  let primaryEmail: string | null = null;
  try {
    const clerkUser = await currentUser();
    primaryEmail =
      clerkUser?.primaryEmailAddress?.emailAddress ??
      clerkUser?.emailAddresses?.[0]?.emailAddress ??
      null;
  } catch {
    primaryEmail = null;
  }

  try {
    // 1. Recherche prioritaire par liaison Account(providerId="clerk", accountId=clerkUserId)
    const linkedAccount = await db.orm.public.Account.where({
      providerId: "clerk",
      accountId: clerkUserId,
    })
      .include("user")
      .first();

    let dbUser = linkedAccount?.user ?? null;

    // 2. Fallback par adresse e-mail vérifiée Clerk si aucune liaison Account n'existe
    if (!dbUser && primaryEmail) {
      dbUser = await db.orm.public.User.where({ email: primaryEmail }).first();
    }

    if (!dbUser) {
      return {
        status: "forbidden",
        reason: "Aucun profil utilisateur correspondant trouvé dans la base de données.",
        userEmail: primaryEmail ?? undefined,
      };
    }

    if (dbUser.status !== "ACTIVE") {
      return {
        status: "blocked",
        reason: `Compte non actif (statut : ${dbUser.status}).`,
      };
    }

    const [security, assignment] = await Promise.all([
      db.orm.public.UserSecurity.where({ userId: dbUser.id }).first(),
      db.orm.public.RoleAssignment.where({ userId: dbUser.id })
        .include("roleConfig")
        .first(),
    ]);

    if (security?.isBlocked) {
      return {
        status: "blocked",
        reason: security.blockReason ?? "Votre compte est actuellement bloqué par la sécurité.",
      };
    }

    // SUPER_ADMIN est un rôle protégé porté par User.role. Une ancienne
    // RoleAssignment (par exemple créée avant la promotion du compte) ne doit
    // jamais pouvoir rétrograder ou bloquer ce compte par effet de bord.
    const persistedUserRole = tryParseRole(dbUser.role);
    const isProtectedSuperAdmin = persistedUserRole === ROLES.SUPER_ADMIN;

    if (!isProtectedSuperAdmin && assignment?.isBlocked) {
      const stillBlocked =
        !assignment.blockedUntil || assignment.blockedUntil.getTime() > Date.now();
      if (stillBlocked) {
        return {
          status: "blocked",
          reason: assignment.blockedReason ?? "Votre attribution de rôle est bloquée.",
        };
      }
    }

    if (!isProtectedSuperAdmin && assignment?.roleConfig && !assignment.roleConfig.isActive) {
      return {
        status: "blocked",
        reason: assignment.roleConfig.blockedReason ?? "Votre rôle est temporairement désactivé.",
      };
    }

    const effectiveRole = (
      isProtectedSuperAdmin
        ? ROLES.SUPER_ADMIN
        : assignment?.roleConfig?.role ?? persistedUserRole ?? ROLES.GUEST
    ) as Role;

    if (effectiveRole !== ROLES.SUPER_ADMIN && effectiveRole !== ROLES.ADMIN) {
      return {
        status: "forbidden",
        reason: "Accès réservé exclusivement aux rôles SUPER_ADMIN et ADMIN.",
        userEmail: dbUser.email,
        currentRole: effectiveRole,
      };
    }

    if (isClerkMfaEnabled() && !hasClerkSecondFactor(sessionClaims)) {
      return { status: "mfa_required" };
    }

    const actorRole: AdminActorRole = effectiveRole;
    return {
      status: "authorized",
      actor: {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        username: dbUser.username,
        role: actorRole,
        level: ROLE_LEVELS[actorRole] as 1 | 2,
      },
    };
  } catch (err) {
    unstable_rethrow(err);
    const message =
      err instanceof Error
        ? err.message
        : "Impossible d'interroger la base de données.";
    return { status: "db_error", message };
  }
}

/**
 * Garde stricte pour les Server Actions RBAC.
 * Lance une erreur typée si l'acteur n'est pas SUPER_ADMIN ou ADMIN actif.
 */
export async function requireAdminRoleActor(): Promise<AdminActorDTO> {
  const outcome = await resolveAdminRoleActor();
  if (outcome.status !== "authorized") {
    if (outcome.status === "unauthenticated") {
      throw new Error("Authentification requise.");
    }
    if (outcome.status === "mfa_required") {
      throw new Error(
        "La vérification multifacteur Clerk est requise pour cette opération.",
      );
    }
    if (outcome.status === "db_error") {
      throw new Error(`Erreur base de données : ${outcome.message}`);
    }
    throw new Error(outcome.reason);
  }
  return outcome.actor;
}

export function ensureActorPermission(
  actor: AdminActorDTO,
  permission: PermissionCode,
): void {
  if (!hasPermission(actor.role, permission)) {
    throw new Error(
      `Action refusée : le rôle ${actor.role} ne dispose pas de la permission "${permission}".`,
    );
  }
}

export function ensureCanAssignTargetRole(
  actor: AdminActorDTO,
  targetRole: Role,
): void {
  if (!canAssignRole(actor.role, targetRole)) {
    throw new Error(
      "Seul le SUPER_ADMIN peut attribuer ou valider un rôle sur un compte.",
    );
  }
}

export function ensureCanManageTargetRole(
  actor: AdminActorDTO,
  targetRole: Role,
): void {
  if (!canManageRole(actor.role, targetRole)) {
    throw new Error(
      `Privilèges insuffisants : ${actor.role} ne peut pas gérer le rôle ${targetRole}.`,
    );
  }
}
