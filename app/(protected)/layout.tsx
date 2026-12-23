// app/(protected)/layout.tsx

import "server-only";

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/prisma/db";
import { hasClerkSecondFactor, isClerkMfaEnabled } from "@/lib/auth/clerk-mfa";
import {
  ROLES,
  ROLE_LEVELS,
  isAdminOrSuperAdmin,
  isStaffRole,
  tryParseRole,
  type Role,
} from "@/lib/rbac/rbac";
import {
  RESTRICTION_MATRIX,
  getGrantedPermissions,
  hasRestriction,
  type PermissionCode,
  type RestrictionCode,
} from "@/lib/rbac/rbac-permissions";
import { SwitchProvider } from "@/components/providers/switch-providers";

interface ProtectedLayoutProps {
  children: ReactNode;
}

type GuardFailureReason =
  | "unauthenticated"
  | "blocked"
  | "forbidden_role"
  | "2fa_required"
  | "db_error";

interface AuthorizedStaffContext {
  userId: string;
  role: Role;
  level: number;
  initialPermissions: PermissionCode[];
  initialRestrictions: Record<RestrictionCode, boolean>;
  requiresAuditApproval: boolean;
}

export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3000'),
  title: "Boutique COGI",
  description: "Vente en ligne - Habillement et divers",
};

function buildRestrictionMap(role: Role): Record<RestrictionCode, boolean> {
  const map = {} as Record<RestrictionCode, boolean>;
  for (const code of Object.keys(RESTRICTION_MATRIX[role]) as RestrictionCode[]) {
    map[code] = hasRestriction(role, code);
  }
  return map;
}

function isFutureDate(value: Date | string | null | undefined): boolean {
  if (!value) return true;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() > Date.now();
}

/**
 * Résout l'identité Clerk puis charge le statut, le rôle effectif, le blocage
 * et les overrides de permissions exclusivement depuis Prisma.
 */
async function resolveStrictStaffLayoutContext(): Promise<
  | { ok: true; data: AuthorizedStaffContext }
  | { ok: false; reason: GuardFailureReason }
> {
  try {
    const { userId: clerkUserId, sessionClaims } = await auth();
    if (!clerkUserId) {
      return { ok: false, reason: "unauthenticated" };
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

    // 1. Liaison explicite Account -> User, avec repli sur email vérifié
    const linkedAccount = await db.orm.public.Account.where({
      providerId: "clerk",
      accountId: clerkUserId,
    })
      .include("user")
      .first();

    let dbUser = linkedAccount?.user ?? null;
    if (!dbUser && primaryEmail) {
      dbUser = await db.orm.public.User.where({ email: primaryEmail }).first();
    }

    if (!dbUser) {
      return { ok: false, reason: "forbidden_role" };
    }

    if (dbUser.status !== "ACTIVE") {
      return { ok: false, reason: "blocked" };
    }

    // 2. Sécurité utilisateur + attribution de rôle en base
    const [security, assignment] = await Promise.all([
      db.orm.public.UserSecurity.where({ userId: dbUser.id }).first(),
      db.orm.public.RoleAssignment.where({ userId: dbUser.id })
        .include("roleConfig")
        .first(),
    ]);

    if (security?.isBlocked && isFutureDate(security.blockedUntil)) {
      return { ok: false, reason: "blocked" };
    }

    const persistedUserRole = tryParseRole(dbUser.role);
    const isProtectedSuperAdmin = persistedUserRole === ROLES.SUPER_ADMIN;

    if (!isProtectedSuperAdmin && assignment?.isBlocked && isFutureDate(assignment.blockedUntil)) {
      return { ok: false, reason: "blocked" };
    }

    if (!isProtectedSuperAdmin && assignment?.roleConfig && !assignment.roleConfig.isActive) {
      return { ok: false, reason: "blocked" };
    }

    // 3. Résolution du rôle effectif et garde stricte Staff (niveaux 1 à 6)
    const candidateRole = isProtectedSuperAdmin
      ? ROLES.SUPER_ADMIN
      : tryParseRole(assignment?.roleConfig?.role) ?? persistedUserRole;

    if (!candidateRole || !isStaffRole(candidateRole) || ROLE_LEVELS[candidateRole] > ROLE_LEVELS.AGENT) {
      return { ok: false, reason: "forbidden_role" };
    }

    // Clerk's signed session claim is the source of truth for MFA completion.
    if (isClerkMfaEnabled() && !hasClerkSecondFactor(sessionClaims)) {
      return { ok: false, reason: "2fa_required" };
    }

    // 5. Overrides actifs et non expirés rattachés à la RoleAssignment de l'utilisateur
    const dbOverrides: Partial<Record<PermissionCode, boolean>> = {};
    if (assignment?.id) {
      const overrides = await db.orm.public.PermissionOverride.where({
        roleAssignmentId: assignment.id,
      })
        .include("permission")
        .all();

      for (const ov of overrides) {
        if (!isFutureDate(ov.expiresAt)) continue;
        const code = ov.permission?.code ?? ov.permissionId;
        if (code && typeof ov.isGranted === "boolean") {
          dbOverrides[code] = ov.isGranted;
        }
      }
    }

    const level = ROLE_LEVELS[candidateRole];
    const initialPermissions = Array.from(
      new Set<PermissionCode>(getGrantedPermissions(candidateRole, dbOverrides)),
    );
    const initialRestrictions = buildRestrictionMap(candidateRole);

    return {
      ok: true,
      data: {
        userId: dbUser.id,
        role: candidateRole,
        level,
        initialPermissions,
        initialRestrictions,
        requiresAuditApproval: isAdminOrSuperAdmin(candidateRole),
      },
    };
  } catch (err) {
    unstable_rethrow(err);
    return { ok: false, reason: "db_error" };
  }
}

export default async function ProtectedLayout({ children }: ProtectedLayoutProps) {
  await connection();

  const result = await resolveStrictStaffLayoutContext();

  if (!result.ok) {
    switch (result.reason) {
      case "unauthenticated":
        redirect("/auth/sign-in?callbackUrl=/admin");
      case "db_error":
        redirect("/auth/sign-in?callbackUrl=/admin");
      case "blocked":
        redirect("/auth/blocked");
      case "2fa_required":
        redirect("/auth/verify-2fa");
      case "forbidden_role":
        redirect("/forbidden");
    }
  }

  const {
    role,
    level,
    initialPermissions,
    initialRestrictions,
    requiresAuditApproval,
  } = result.data;

  return (
    <SwitchProvider
      initialRole={role}
      initialLevel={level}
      initialPermissions={initialPermissions}
      initialRestrictions={initialRestrictions}
      requiresAuditApproval={requiresAuditApproval}
    >
      <div className="flex min-h-screen flex-col bg-cyan-50">{children}</div>
    </SwitchProvider>
  );
}
