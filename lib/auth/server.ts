
// lib/auth/server.ts
// ============================================
// SERVER AUTH FACADE — Couche d'abstraction RBAC unifiée
// ============================================
// Ce fichier est le POINT D'ENTRÉE UNIQUE pour toute logique d'authentification
// et d'autorisation côté serveur dans Boutiquecogi4.
//
// RESPONSABILITÉS :
//   1. Gestion atomique de la session (cache + singleton)
//   2. Guards hiérarchiques (Level 1-8) avec redirections
//   3. Vérification des permissions avec héritage
//   4. Vérification des restrictions (quotas, feature flags)
//   5. Audit et traçabilité (userId, timestamp, action)
//   6. Exposition d'APIs typées pour Server Components & Server Actions
//
// RÈGLES D'OR :
//   - TOUJOURS passer par les guards pour les Server Components
//   - TOUJOURS utiliser les wrappers pour les Server Actions

import { redirect, unstable_rethrow } from "next/navigation";
import { headers } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/prisma/db";
import { generateUUIDv7 } from "@/lib/utils/uuid";
import { enqueueAuditEvent } from "@/lib/security/audit/outbox/outbox.service";
import {
  hasClerkSecondFactor,
  isClerkMfaEnabled,
  requiresClerkSecondFactor,
} from "@/lib/auth/clerk-mfa";

// Helper: MFA is effectively disabled when CLERK_MFA_ENABLED is not "true"
// In that case, 2FA verification is automatically considered valid
const isMFAEnabled = isClerkMfaEnabled();

// is2FAVerified: valid when MFA is disabled OR second factor is verified
// When CLERK_MFA_ENABLED is not "true", 2FA is considered bypassed
const is2FAVerified = !isMFAEnabled;

import {
  // Types
  type Role,
  type PermissionCode,
  type Restriction,
  // Constants
  ROLES,
  ROLE_LEVELS,
  RESTRICTIONS,
  // Core functions
  getRoleLevel,
  canManageRole,
  hasPermission,
  hasAllPermissions,
  hasAnyPermission,
  getRestrictionValue,
  isRestrictionEnabled,
  getNumericRestriction,
  isAdminOrSuperAdmin,
  // Client helpers
  getClientPermissions,
  getClientRestrictions,
} from "@/lib/rbac/rbac";
import {
  getGrantedPermissions,
  getActiveRestrictions,
} from "@/lib/rbac/rbac-permissions";

type ToggleState = "ON" | "OFF";

// ═══════════════════════════════════════════
// SECTION 1: TYPES EXPORTS
// ═══════════════════════════════════════════

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  level: number;
  image?: string | null;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 
 * Contexte d'autorisation complet pour une requête.
 * Passé aux Server Actions et aux composants enfants.
 */
export interface AuthContext {
  user: AuthenticatedUser;
  level: number;
  is2FAVerified: boolean;
  clerkUserId?: string | null;
  sessionId?: string | null;
  permissions: Set<PermissionCode>;
  restrictions: Map<Restriction, string | ToggleState>;
  isAuthenticated: true;
  timestamp: number;
}

/**
 * Résultat d'une vérification de quota.
 */
export interface QuotaCheckResult {
  allowed: boolean;
  current: number;
  limit: number;
  remaining: number;
  restriction: Restriction;
}

export type AuditSeverity = "INFO" | "WARNING" | "CRITICAL";

/**
 * Entrée d'audit pour traçabilité.
 */
export interface AuditEntry {
  userId?: string | null;
  clerkUserId?: string | null;
  sessionId?: string | null;
  role: Role;
  /** Derived from role if not explicitly provided */
  roleLevel?: number;
  action: string;
  resource: string;
  resourceId?: string;
  actorName?: string | null;
  actorEmail?: string | null;
  severity?: AuditSeverity;
  success: boolean;
  details?: string;
  reason?: string;
  metadata?: Record<string, unknown>;
  timestamp: Date;
  ip?: string;
  userAgent?: string;
}

// ═══════════════════════════════════════════
// SECTION 2: CACHE DE SESSION (Clerk + Prisma ORM 8 Postgres)
// ═══════════════════════════════════════════

export interface ClerkPrismaSession {
  clerkUserId: string;
  sessionId: string | null;
  is2FAVerified: boolean;
  user: {
    id: string;
    clerkId: string | null;
    email: string;
    name: string | null;
    role: Role;
    image: string | null;
    emailVerified: boolean;
    status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
    createdAt: Date;
    updatedAt: Date;
  };
  overrides: Partial<Record<PermissionCode, boolean>>;
}

function extractClerkRole(claims: unknown): Role | null {
  if (!claims || typeof claims !== "object") return null;
  const record = claims as Record<string, unknown>;
  const metadata =
    (record.metadata as Record<string, unknown> | undefined) ??
    (record.publicMetadata as Record<string, unknown> | undefined) ??
    {};
  if (typeof metadata.role === "string") {
    return normalizeRole(metadata.role);
  }
  return null;
}

/**
 * Cache React par requête pour dédupliquer la résolution de session Clerk + Prisma ORM 8.
 */
const _cachedGetSession = cache(async (): Promise<ClerkPrismaSession | null> => {
  await connection();
  const { userId: clerkUserId, sessionId, sessionClaims } = await auth();
  if (!clerkUserId) {
    return null;
  }

  let dbUser = await db.orm.public.User.where({ clerkId: clerkUserId })
    .include("userSecurity")
    .include("roleAssignment", (ra) => ra.include("roleConfig"))
    .first();

  if (!dbUser) {
    const clerkUser = await currentUser().catch(() => null);
    const primaryEmail =
      clerkUser?.primaryEmailAddress?.emailAddress ??
      clerkUser?.emailAddresses?.[0]?.emailAddress ??
      null;

    if (primaryEmail) {
      dbUser = await db.orm.public.User.where({ email: primaryEmail })
        .include("userSecurity")
        .include("roleAssignment", (ra) => ra.include("roleConfig"))
        .first();
    }
  }

  if (!dbUser || dbUser.status !== "ACTIVE") {
    return null;
  }

  if (dbUser.userSecurity?.isBlocked) {
    return null;
  }

  const assignment = dbUser.roleAssignment;
  if (assignment?.isBlocked) {
    const stillBlocked =
      !assignment.blockedUntil || assignment.blockedUntil.getTime() > Date.now();
    if (stillBlocked) {
      return null;
    }
  }

  if (assignment?.roleConfig && !assignment.roleConfig.isActive) {
    return null;
  }

  const overrides: Partial<Record<PermissionCode, boolean>> = {};
  if (assignment?.id) {
    const now = Date.now();
    const dbOverrides = await db.orm.public.PermissionOverride.where({
      roleAssignmentId: assignment.id,
    })
      .include("permission")
      .all();

    for (const ov of dbOverrides) {
      if (ov.expiresAt && ov.expiresAt.getTime() <= now) continue;
      if (ov.permission?.code) {
        overrides[ov.permission.code] = ov.isGranted;
      }
    }
  }

  const rawRole =
    assignment?.roleConfig?.role ??
    dbUser.role ??
    extractClerkRole(sessionClaims) ??
    ROLES.USER;

  return {
    clerkUserId,
    sessionId: sessionId ?? null,
    is2FAVerified: !isClerkMfaEnabled() || hasClerkSecondFactor(sessionClaims),
    user: {
      id: dbUser.id,
      clerkId: dbUser.clerkId,
      email: dbUser.email,
      name: dbUser.name,
      role: normalizeRole(String(rawRole)),
      image: dbUser.image,
      emailVerified: dbUser.emailVerified,
      status: dbUser.status,
      createdAt: dbUser.createdAt,
      updatedAt: dbUser.updatedAt,
    },
    overrides,
  };
});

export async function getCachedSession(): Promise<ClerkPrismaSession | null> {
  return _cachedGetSession();
}

// ═══════════════════════════════════════════
// SECTION 3: RÉSOLUTION COMPLÈTE DU CONTEXT
// ═══════════════════════════════════════════

/**
 * Résout le contexte d'autorisation COMPLET en une seule passe.
 * Charge la session Clerk + utilisateur Prisma ORM 8 + permissions + restrictions.
 *
 * Usage : Server Components qui ont besoin de tout le contexte RBAC.
 */
export async function resolveAuthContext(): Promise<AuthContext | null> {
  const session = await getCachedSession();

  if (!session?.user) {
    return null;
  }

  const role = normalizeRole(session.user.role);
  const level = getRoleLevel(role);

  const [permissions, restrictions] = await Promise.all([
    resolveEffectivePermissions(role, session.overrides),
    resolveEffectiveRestrictions(role),
  ]);

  const user: AuthenticatedUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role,
    level,
    image: session.user.image,
    emailVerified: session.user.emailVerified,
    createdAt: session.user.createdAt,
    updatedAt: session.user.updatedAt,
  };

  return {
    user,
    level,
    is2FAVerified: session.is2FAVerified,
    clerkUserId: session.clerkUserId,
    sessionId: session.sessionId,
    permissions,
    restrictions,
    isAuthenticated: true,
    timestamp: Date.now(),
  };
}

/**
 * Version synchrone/asymétrique du contexte (pour les cas où on a déjà le rôle).
 * À utiliser quand resolveAuthContext() a déjà été appelé en amont.
 */
export function createAuthContextFromRole(
  role: Role,
  userData: Partial<AuthenticatedUser>,
): Promise<AuthContext> {
  return (async () => {
    const [permissions, restrictions] = await Promise.all([
      resolveEffectivePermissions(role),
      resolveEffectiveRestrictions(role),
    ]);
    const level = getRoleLevel(role);

    return {
      user: {
        id: userData.id ?? "",
        email: userData.email ?? "",
        name: userData.name ?? null,
        role,
        level,
        image: userData.image,
        emailVerified: userData.emailVerified ?? false,
        createdAt: userData.createdAt ?? new Date(),
        updatedAt: userData.updatedAt ?? new Date(),
      },
      level,
      is2FAVerified: true,
      permissions,
      restrictions,
      isAuthenticated: true,
      timestamp: Date.now(),
    };
  })();
}

// ═══════════════════════════════════════════
// SECTION 4: GUARDS SERVER COMPONENTS (redirect)
// ═══════════════════════════════════════════

/**
 * Guard : exige une authentification valide.
 * Redirige vers /auth/sign-in si non authentifié.
 *
 * @returns AuthContext complet
 */
export async function guardAuth(
  redirectTo: string = "/auth/sign-in",
): Promise<AuthContext> {
  const context = await resolveAuthContext();

  if (!context) {
    redirect(redirectTo);
  }

  if (
    isClerkMfaEnabled() &&
    requiresClerkSecondFactor(context.user.level) &&
    !context.is2FAVerified
  ) {
    redirect("/auth/verify-2fa");
  }

  return context;
}

/**
 * Guard : exige une permission spécifique.
 * Redirige vers /unauthorized si refusé.
 *
 * @returns AuthContext filtré (la permission est garantie)
 */
export async function guardPermission(
  permission: PermissionCode,
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  if (!context.permissions.has(permission)) {
    redirect(redirectTo);
  }

  return context;
}

/**
 * Guard : exige TOUTES les permissions listées.
 */
export async function guardAllPermissions(
  permissions: PermissionCode[],
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  const hasAll = permissions.every((p) => context.permissions.has(p));
  if (!hasAll) {
    redirect(redirectTo);
  }

  return context;
}

/**
 * Guard : exige AU MOINS UNE des permissions listées.
 */
export async function guardAnyPermission(
  permissions: PermissionCode[],
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  const hasAny = permissions.some((p) => context.permissions.has(p));
  if (!hasAny) {
    redirect(redirectTo);
  }

  return context;
}

/**
 * Guard : exige un niveau hiérarchique minimum.
 * Level 1 = SUPER_ADMIN (plus permissif), Level 7 = GUEST (moins permissif).
 */
export async function guardMinLevel(
  minLevel: number,
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  if (context.user.level > minLevel) {
    redirect(redirectTo);
  }

  return context;
}

/**
 * Guard : exige un niveau hiérarchique maximum (rare, pour les zones réservées aux juniors).
 */
export async function guardMaxLevel(
  maxLevel: number,
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  if (context.user.level < maxLevel) {
    redirect(redirectTo);
  }

  return context;
}

/**
 * Guard : exige ADMIN ou SUPER_ADMIN.
 * C'est le guard le plus strict pour les opérations critiques.
 */
export async function guardAdmin(
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  if (!isAdminOrSuperAdmin(context.user.role)) {
    redirect(redirectTo);
  }

  return context;
}

/**
 * Guard : exige SUPER_ADMIN uniquement.
 */
export async function guardSuperAdmin(
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  if (context.user.role !== ROLES.SUPER_ADMIN) {
    redirect(redirectTo);
  }

  return context;
}

/**
 * Guard : vérifie qu'un utilisateur peut gérer un autre rôle.
 * Utilisé dans les pages de gestion des utilisateurs.
 */
export async function guardCanManageRole(
  targetRole: Role,
  redirectTo: string = "/unauthorized",
): Promise<AuthContext> {
  const context = await guardAuth();

  if (!canManageRole(context.user.role, targetRole)) {
    redirect(redirectTo);
  }

  return context;
}

// ═══════════════════════════════════════════
// SECTION 5: GUARDS SERVER ACTIONS (throw)
// ═══════════════════════════════════════════

/**
 * Erreur standardisée pour les refus d'autorisation en Server Action.
 */
export class AuthorizationError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(
    message: string,
    code: string = "FORBIDDEN",
    statusCode: number = 403,
  ) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Wrapper Server Action : exige authentification.
 * Jette AuthorizationError si non authentifié.
 */
export async function actionRequireAuth<T>(
  action: (context: AuthContext) => Promise<T>,
): Promise<T> {
  const context = await resolveAuthContext();

  if (!context) {
    throw new AuthorizationError(
      "Authentification requise.",
      "UNAUTHENTICATED",
      401,
    );
  }

  if (
    isClerkMfaEnabled() &&
    requiresClerkSecondFactor(context.user.level) &&
    !context.is2FAVerified
  ) {
    throw new AuthorizationError(
      "La vérification multifacteur Clerk est requise pour ce rôle.",
      "MFA_REQUIRED",
      403,
    );
  }

  return action(context);
}

/**
 * Wrapper Server Action : exige une permission.
 */
export async function actionRequirePermission<T>(
  permission: PermissionCode,
  action: (context: AuthContext) => Promise<T>,
): Promise<T> {
  return actionRequireAuth(async (context) => {
    if (!context.permissions.has(permission)) {
      throw new AuthorizationError(
        `Permission '${permission}' requise.`,
        "MISSING_PERMISSION",
        403,
      );
    }
    return action(context);
  });
}

/**
 * Wrapper Server Action : exige TOUTES les permissions.
 */
export async function actionRequireAllPermissions<T>(
  permissions: PermissionCode[],
  action: (context: AuthContext) => Promise<T>,
): Promise<T> {
  return actionRequireAuth(async (context) => {
    const missing = permissions.filter((p) => !context.permissions.has(p));
    if (missing.length > 0) {
      throw new AuthorizationError(
        `Permissions manquantes: ${missing.join(", ")}`,
        "MISSING_PERMISSIONS",
        403,
      );
    }
    return action(context);
  });
}

/**
 * Wrapper Server Action : exige AU MOINS UNE permission.
 */
export async function actionRequireAnyPermission<T>(
  permissions: PermissionCode[],
  action: (context: AuthContext) => Promise<T>,
): Promise<T> {
  return actionRequireAuth(async (context) => {
    const hasAny = permissions.some((p) => context.permissions.has(p));
    if (!hasAny) {
      throw new AuthorizationError(
        `Au moins une des permissions suivantes est requise: ${permissions.join(", ")}`,
        "MISSING_PERMISSION",
        403,
      );
    }
    return action(context);
  });
}

/**
 * Wrapper Server Action : exige niveau minimum.
 */
export async function actionRequireMinLevel<T>(
  minLevel: number,
  action: (context: AuthContext) => Promise<T>,
): Promise<T> {
  return actionRequireAuth(async (context) => {
    if (context.user.level > minLevel) {
      throw new AuthorizationError(
        `Niveau ${minLevel} ou supérieur requis (actuel: ${context.user.level}).`,
        "INSUFFICIENT_LEVEL",
        403,
      );
    }
    return action(context);
  });
}

/**
 * Wrapper Server Action : exige ADMIN ou SUPER_ADMIN.
 */
export async function actionRequireAdmin<T>(
  action: (context: AuthContext) => Promise<T>,
): Promise<T> {
  return actionRequireAuth(async (context) => {
    if (!isAdminOrSuperAdmin(context.user.role)) {
      throw new AuthorizationError(
        "Opération réservée aux administrateurs.",
        "ADMIN_REQUIRED",
        403,
      );
    }
    return action(context);
  });
}

/**
 * Wrapper Server Action : exige SUPER_ADMIN uniquement.
 */
export async function actionRequireSuperAdmin<T>(
  action: (context: AuthContext) => Promise<T>,
): Promise<T> {
  return actionRequireAuth(async (context) => {
    if (context.user.role !== ROLES.SUPER_ADMIN) {
      throw new AuthorizationError(
        "Opération réservée au SUPER_ADMIN.",
        "SUPER_ADMIN_REQUIRED",
        403,
      );
    }
    return action(context);
  });
}

// ═══════════════════════════════════════════
// SECTION 6: VÉRIFICATION DES RESTRICTIONS
// ═══════════════════════════════════════════

/**
 * Vérifie un quota numérique (ex: max_products_per_user).
 * Retourne un résultat détaillé avec remaining.
 */
export async function checkQuota(
  role: Role,
  restriction: Restriction,
  currentValue: number,
): Promise<QuotaCheckResult> {
  const limit = (await getNumericRestriction(restriction)) ?? Number.POSITIVE_INFINITY;

  return {
    allowed: currentValue < limit,
    current: currentValue,
    limit,
    remaining: Math.max(0, limit - currentValue),
    restriction,
  };
}

/**
 * Vérifie un quota depuis le contexte (usage dans Server Action).
 * Jette AuthorizationError si le quota est dépassé.
 */
export async function enforceQuota(
  context: AuthContext,
  restriction: Restriction,
  currentValue: number,
): Promise<QuotaCheckResult> {
  const result = await checkQuota(context.user.role, restriction, currentValue);

  if (!result.allowed) {
    throw new AuthorizationError(
      `Quota dépassé: ${restriction} (limite: ${result.limit}, actuel: ${result.current}).`,
      "QUOTA_EXCEEDED",
      429,
    );
  }

  return result;
}

/**
 * Vérifie si une feature flag est activée pour le rôle.
 */
export async function checkFeatureFlag(
  role: Role,
  restriction: Restriction,
): Promise<boolean> {
  return isRestrictionEnabled(role, restriction);
}

/**
 * Vérifie si l'utilisateur est restreint à ses propres données.
 */
export async function isRestrictedToOwnData(role: Role): Promise<boolean> {
  return isRestrictionEnabled(role, "restricted_to_own_data" as Restriction);
}

/**
 * Vérifie si l'approbation est requise pour les suppressions.
 */
export async function isApprovalRequiredForDelete(
  role: Role,
): Promise<boolean> {
  return isRestrictionEnabled(
    role,
    "require_approval_for_delete" as Restriction,
  );
}

// ═══════════════════════════════════════════
// SECTION 7: AUDIT & TRAÇABILITÉ
// ═══════════════════════════════════════════

/**
 * Enregistre une entrée d'audit en base de données (Prisma ORM 8 Postgres + contexte Clerk).
 * Ne bloque jamais le flux principal (fire-and-forget sécurisé, tolérant hors requête HTTP).
 */
export async function logAudit(
  entry: Omit<AuditEntry, "timestamp">,
): Promise<void> {
  const [headersList, clerkAuth] = await Promise.all([
    headers().catch(() => null),
    auth().catch(() => null),
  ]);

  const forwardedIp = headersList
    ?.get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const realIp = headersList?.get("x-real-ip")?.trim();
  const clientIp = entry.ip ?? (forwardedIp || realIp || undefined);
  const userAgent =
    entry.userAgent ?? (headersList?.get("user-agent")?.trim() || undefined);

  const clerkUserId = entry.clerkUserId ?? clerkAuth?.userId ?? null;
  const sessionId = entry.sessionId ?? clerkAuth?.sessionId ?? null;
  const resolvedUserId =
    entry.userId && entry.userId !== "anonymous"
      ? entry.userId
      : (clerkUserId ?? entry.userId ?? "anonymous");

  const timestamp = new Date();
  const roleLevel = entry.roleLevel ?? getRoleLevel(entry.role);
  const severity: AuditSeverity =
    entry.severity ?? (entry.success ? "INFO" : "WARNING");

  const fullEntry: AuditEntry = {
    ...entry,
    userId: resolvedUserId,
    clerkUserId,
    sessionId,
    roleLevel,
    severity,
    timestamp,
    ip: clientIp,
    userAgent,
  };

  // Fire-and-forget via Prisma ORM 8 Postgres : ne bloque jamais le flux principal
  void (async () => {
    try {
      await db.transaction((tx) => enqueueAuditEvent(tx, {
        eventType: fullEntry.action,
        userId: resolvedUserId,
        actorId: clerkUserId ?? resolvedUserId,
        actorType: clerkUserId ? "user" : "anonymous",
        roleLevel,
        action: fullEntry.action,
        actorName: fullEntry.actorName ?? undefined,
        actorEmail: fullEntry.actorEmail ?? undefined,
        severity,
        entity: fullEntry.resource ?? undefined,
        entityId: fullEntry.resourceId ?? undefined,
        details: fullEntry.details ?? undefined,
        error: !fullEntry.success ? (fullEntry.details ?? undefined) : undefined,
        reason: fullEntry.reason ?? undefined,
        requestContext: {
          ipAddress: fullEntry.ip ?? undefined,
          userAgent: fullEntry.userAgent ?? undefined,
          sessionId: sessionId ?? undefined,
        },
        status: fullEntry.success ? "SUCCESS" : "FAILED",
        metadata: {
          role: fullEntry.role,
          targetType: fullEntry.resource,
          clerkUserId,
          details: fullEntry.details ?? null,
          success: fullEntry.success,
          timestamp: fullEntry.timestamp.toISOString(),
          ...(fullEntry.metadata ?? {}),
        },
      }));
    } catch (err: unknown) {
      console.error("[AUDIT_LOG_ERROR]", err);
    }
  })();
}

/**
 * Wrapper audité pour les Server Actions critiques.
 * Log automatiquement le succès ou l'échec avec identité Clerk + Prisma ORM 8.
 */
export async function withAudit<T>(
  action: string,
  resource: string,
  fn: (context: AuthContext) => Promise<T>,
  resourceId?: string,
): Promise<T> {
  return actionRequireAuth(async (context) => {
    try {
      const result = await fn(context);

      void logAudit({
        userId: context.user.id,
        clerkUserId: context.clerkUserId ?? null,
        sessionId: context.sessionId ?? null,
        actorName: context.user.name,
        actorEmail: context.user.email,
        role: context.user.role,
        roleLevel: context.user.level,
        action,
        resource,
        resourceId,
        success: true,
      });

      return result;
    } catch (error) {
      void logAudit({
        userId: context.user.id,
        clerkUserId: context.clerkUserId ?? null,
        sessionId: context.sessionId ?? null,
        actorName: context.user.name,
        actorEmail: context.user.email,
        role: context.user.role,
        roleLevel: context.user.level,
        action,
        resource,
        resourceId,
        success: false,
        severity: "WARNING",
        details: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  });
}

// ═══════════════════════════════════════════
// SECTION 8: HELPERS DE FILTRAGE (own data)
// ═══════════════════════════════════════════

/**
 * Construit une clause WHERE Prisma pour restreindre aux données de l'utilisateur.
 * Si le rôle n'a pas RESTRICTED_TO_OWN_DATA, retourne {} (pas de filtre).
 */
export async function buildOwnDataFilter(
  role: Role,
  userId: string,
): Promise<{ userId?: string }> {
  const restricted = await isRestrictedToOwnData(role);
  return restricted ? { userId } : {};
}

/**
 * Version synchrone (si on a déjà le contexte).
 */
export function buildOwnDataFilterSync(context: AuthContext): {
  userId?: string;
} {
  const restricted =
    context.restrictions.get("restricted_to_own_data" as Restriction) === "ON";
  return restricted ? { userId: context.user.id } : {};
}

/**
 * Détermine si un utilisateur a le droit d'accéder aux données d'un utilisateur cible (targetUserId).
 *
 * RÈGLE D'OR (Fail-closed & Isolation stricte) :
 * 1. Tout utilisateur a TOUJOURS accès à ses propres données (targetUserId === context.user.id).
 * 2. Un utilisateur ne peut JAMAIS accéder aux données d'un autre utilisateur (targetUserId !== context.user.id),
 *    SAUF s'il détient une permission RBAC accordée (ex: "order:read:any", "users:read") ou un rôle d'administration (Level 1-2).
 */
export function canAccessUserData(
  context: AuthContext | null | undefined,
  targetUserId: string | null | undefined,
  requiredPermissions: PermissionCode | PermissionCode[] = [],
  options?: {
    minRoleLevel?: number;
    action?: string;
    resource?: string;
    resourceId?: string;
  },
): boolean {
  try {
    assertAccessUserData(context, targetUserId, requiredPermissions, options);
    return true;
  } catch {
    return false;
  }
}

/**
 * Valide l'accès aux données d'un utilisateur (ownership OU permission RBAC) en mode fail-closed.
 * Lève AuthorizationError si l'accès est refusé et consigne l'événement dans le journal d'audit.
 */
export function assertAccessUserData(
  context: AuthContext | null | undefined,
  targetUserId: string | null | undefined,
  requiredPermissions: PermissionCode | PermissionCode[] = [],
  options?: {
    minRoleLevel?: number;
    action?: string;
    resource?: string;
    resourceId?: string;
  },
): asserts context is AuthContext & { user: NonNullable<AuthContext["user"]> } {
  const action = options?.action ?? "access_user_data";
  const resource = options?.resource ?? "user_data";
  const resourceId = options?.resourceId ?? targetUserId ?? undefined;

  if (!context || !context.user) {
    void logAudit({
      userId: "anonymous",
      role: ROLES.GUEST,
      roleLevel: ROLE_LEVELS[ROLES.GUEST],
      action,
      resource,
      resourceId,
      success: false,
      details: "Authentification requise pour accéder aux données utilisateur",
    });
    throw new AuthorizationError(
      "Authentification requise pour accéder à cette ressource.",
      "UNAUTHENTICATED",
      401,
    );
  }

  if (typeof targetUserId !== "string" || targetUserId.trim().length === 0) {
    throw new AuthorizationError(
      "Identifiant utilisateur cible invalide ou manquant.",
      "INVALID_TARGET_USER",
      400,
    );
  }

  // 1. Autorisé si l'utilisateur est le propriétaire de la ressource
  if (context.user.id === targetUserId) {
    return;
  }

  // 2. Si ce n'est pas le propriétaire, vérifier les privilèges RBAC
  const permissionsList = Array.isArray(requiredPermissions)
    ? requiredPermissions
    : [requiredPermissions];

  const hasExplicitPermission = permissionsList.some((perm) => {
    return context.permissions.has(perm);
  });

  const minLevel = options?.minRoleLevel ?? 2; // Par défaut, Admin (Level 2) ou Super-Admin (Level 1)
  const hasSufficientLevel =
    typeof context.user.level === "number" && context.user.level <= minLevel;

  if (hasExplicitPermission || hasSufficientLevel) {
    return;
  }

  // 3. Violation d'accès détectée (tentative IDOR / BOLA) -> Fail-closed + Audit
  void logAudit({
    userId: context.user.id,
    role: context.user.role,
    roleLevel: context.user.level,
    action,
    resource,
    resourceId,
    success: false,
    details: `Tentative d'accès non autorisé aux données de l'utilisateur ${targetUserId} par ${context.user.id}`,
  });

  throw new AuthorizationError(
    "Accès refusé : vous n'avez pas l'autorisation d'accéder aux données d'un autre utilisateur.",
    "FORBIDDEN",
    403,
  );
}

// ═══════════════════════════════════════════
// SECTION 9: COMPATIBILITÉ (deprecated)
// ═══════════════════════════════════════════

/**
 * @deprecated Utilisez guardAuth() à la place.
 * Maintenu pour compatibilité avec l'ancien code.
 */
export async function requireAuth(
  redirectTo: string = "/auth/sign-in",
): Promise<AuthenticatedUser> {
  const context = await guardAuth(redirectTo);
  return context.user;
}

/**
 * @deprecated Utilisez guardPermission() à la place.
 */
export async function requirePermission(
  permission: PermissionCode,
  redirectTo: string = "/unauthorized",
): Promise<AuthenticatedUser> {
  const context = await guardPermission(permission, redirectTo);
  return context.user;
}

/**
 * @deprecated Utilisez resolveAuthContext() à la place.
 */
export async function getServerSession() {
  return getCachedSession();
}

const ROLE_DETAILS: Record<string, { name: string; color: string }> = {
  SUPER_ADMIN: { name: "Super-Admin", color: "#ef4444" },
  ADMIN: { name: "Admin", color: "#f97316" },
  MANAGER: { name: "Manager", color: "#3b82f6" },
  SUPERVISOR: { name: "Supervisor", color: "#8b5cf6" },
  TEAM_LEADER: { name: "Team_leader", color: "#10b981" },
  AGENT: { name: "Agent", color: "#10b981" },
  USER: { name: "User", color: "#6b7280" },
  GUEST: { name: "Guest", color: "#9ca3af" },
};

/**
 * Récupère la session enrichie avec les rôles, niveaux et permissions (compatibilité RBAC).
 *
 * ISOLATION DE DÉFAILLANCE : une panne du store sous-jacent (Redis/Prisma)
 * ne doit jamais produire une erreur de runtime opaque. L'erreur d'origine
 * est journalisée avec son vrai contexte (message + stack + cause) puis une
 * exception explicite est levée.
 *
 * Stratégie retenue : THROW (≠ return null) — retourner null signifierait
 * « non authentifié » et redirigerait vers /auth/sign-in un utilisateur
 * pourtant connecté, masquant la vraie cause (indisponibilité du store).
 */
export async function getServerRBACSession() {
  await connection();
  let context: Awaited<ReturnType<typeof resolveAuthContext>>;
  try {
    context = await resolveAuthContext();
  } catch (error: unknown) {
    unstable_rethrow(error);
    // Log critique avec le vrai contexte (jamais un objet vide) :
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(
      "[Auth:Critical] Failed to resolve session due to underlying store failure:",
      {
        message: err.message,
        name: err.name,
        stack: err.stack,
      }
    );
    // Exception HTTP propre et explicite (503-equivalent) — la stack d'origine
    // est conservée via `cause` pour l'audit.
    throw new Error("Authentication service temporarily unavailable", {
      cause: err,
    });
  }
  if (!context) {
    return null;
  }

  const { role, level, id } = context.user;
  const roleInfo = ROLE_DETAILS[role] || { name: role, color: "#6b7280" };

  return {
    level,
    userId: id,
    roleCode: role,
    is2FAVerified: context.is2FAVerified,
    user: {
      id,
      name: context.user.name,
      email: context.user.email,
      image: context.user.image ?? null,
    },
    role: roleInfo,
    effectivePermissions: context.permissions,
  };
}

// ═══════════════════════════════════════════
// SECTION 10: EXPORTS NOMMÉS (réexportation)
// ═══════════════════════════════════════════

// Réexporte tout le moteur RBAC pour un import unique
export {
  ROLES,
  ROLE_LEVELS,
  RESTRICTIONS,
  normalizeRole,
  getRoleLevel,
  isRoleAboveOrEqual,
  canManageRole,
  hasPermission,
  hasAllPermissions,
  hasAnyPermission,
  getRestrictionValue,
  isRestrictionEnabled,
  getNumericRestriction,
  isAdminOrSuperAdmin,
  getClientPermissions,
  getClientRestrictions,
};

export type { Role, PermissionCode, Restriction, ToggleState };

function isRoleAboveOrEqual(role: Role, requiredRole: Role): boolean {
  return getRoleLevel(role) <= getRoleLevel(requiredRole);
}

function normalizeRole(arg0: string): Role {
  if (typeof arg0 !== "string") {
    return ROLES.GUEST;
  }

  const normalized = arg0.trim().toUpperCase().replace(/[\s-]+/g, "_");
  const role = Object.values(ROLES).find(
    (candidate) => candidate.toUpperCase() === normalized,
  );

  return role ?? ROLES.GUEST;
}

async function resolveEffectivePermissions(
  role: string,
  overrides?: Partial<Record<PermissionCode, boolean>>,
): Promise<Set<PermissionCode>> {
  const normalizedRole = normalizeRole(role);
  const granted = getGrantedPermissions(normalizedRole, overrides);
  const clientFallback = getClientPermissions(normalizedRole);

  return new Set([...clientFallback, ...granted]);
}

async function resolveEffectiveRestrictions(
  role: string,
): Promise<Map<Restriction, string | ToggleState>> {
  const normalizedRole = normalizeRole(role);
  const active = getActiveRestrictions(normalizedRole);
  const clientFallback = getClientRestrictions(normalizedRole);
  const map = new Map<Restriction, string | ToggleState>();

  for (const restriction of clientFallback) {
    map.set(restriction, "ON");
  }
  for (const restriction of active) {
    map.set(restriction as Restriction, "ON");
  }
  return map;
}

