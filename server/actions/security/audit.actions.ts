'use server';

import { auth, clerkClient } from '@clerk/nextjs/server';
import { z } from 'zod';
import { headers } from 'next/headers';
import { db } from '@/prisma/db';
import { enqueueAuditEvent } from '@/lib/security/audit/outbox/outbox.service';

const RoleEnum = z.enum([
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'SUPERVISOR',
  'TEAM_LEADER',
  'AGENT',
  'USER',
  'GUEST',
]);

const SeverityEnum = z.enum(['INFO', 'LOW', 'WARNING', 'ERROR', 'CRITICAL']);
const StatusEnum = z.enum(['SUCCESS', 'FAILED', 'PENDING']);

const CreateAuditEventSchema = z.object({
  eventType: z.string().trim().min(2).max(120),
  action: z.string().trim().min(2).max(120),
  entity: z.string().trim().max(60).optional(),
  entityId: z.string().trim().max(120).optional(),
  targetUserId: z.string().trim().max(120).optional(),
  severity: SeverityEnum.default('INFO'),
  status: StatusEnum.default('SUCCESS'),
  reason: z.string().trim().max(2000).optional(),
  oldValue: z.unknown().optional(),
  newValue: z.unknown().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  correlationId: z.string().trim().max(120).optional(),
  traceId: z.string().trim().max(120).optional(),
  minRequiredRoleLevel: z.number().int().min(1).max(6).default(2),
});

export type CreateAuditEventInput = z.infer<typeof CreateAuditEventSchema>;

export type AuditActionResult =
  | { ok: true; outboxId: string; eventId: string | null }
  | { ok: false; code: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'VALIDATION_ERROR' | 'INTERNAL_ERROR'; message: string };

const ROLE_TO_LEVEL: Record<string, number> = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  MANAGER: 3,
  SUPERVISOR: 4,
  TEAM_LEADER: 5,
  AGENT: 6,
  USER: 7,
  GUEST: 8,
};

function resolveRoleLevel(role: unknown, claimLevel: unknown): number {
  if (typeof claimLevel === 'number' && Number.isInteger(claimLevel) && claimLevel >= 1 && claimLevel <= 8) {
    return claimLevel;
  }
  if (typeof role === 'string' && role in ROLE_TO_LEVEL) {
    return ROLE_TO_LEVEL[role];
  }
  return 8;
}

function extractRequestContext(hdrs: Headers) {
  const forwardedFor = hdrs.get('x-forwarded-for');
  const ipAddress =
    forwardedFor?.split(',')[0]?.trim() ||
    hdrs.get('x-real-ip')?.trim() ||
    null;

  return {
    ipAddress: ipAddress ?? undefined,
    userAgent: hdrs.get('user-agent') ?? undefined,
    requestPath: hdrs.get('x-invoke-path') ?? hdrs.get('referer') ?? undefined,
    requestMethod: 'POST',
    traceId: hdrs.get('x-trace-id') ?? undefined,
    correlationId: hdrs.get('x-correlation-id') ?? undefined,
  };
}

export async function recordAuditEventAction(
  rawInput: CreateAuditEventInput,
): Promise<AuditActionResult> {
  try {
    // 1. Authentification Clerk stricte
    const { userId, sessionId, sessionClaims } = await auth();
    if (!userId) {
      return { ok: false, code: 'UNAUTHENTICATED', message: 'Session Clerk invalide ou absente.' };
    }

    // 2. Validation Zod
    const parsed = CreateAuditEventSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Payload d’audit invalide.',
      };
    }
    const input = parsed.data;

    // 3. Résolution du rôle & hiérarchie descendante (1 = SUPER_ADMIN ... 6 = AGENT)
    const claimsMeta = (sessionClaims?.metadata ?? sessionClaims?.publicMetadata ?? {}) as {
      role?: string;
      roleLevel?: number;
      impersonatedBy?: string;
    };
    const roleParsed = RoleEnum.safeParse(claimsMeta.role);
    const roleName = roleParsed.success ? roleParsed.data : 'USER';
    const actorRoleLevel = resolveRoleLevel(roleName, claimsMeta.roleLevel);

    if (actorRoleLevel > input.minRequiredRoleLevel) {
      return {
        ok: false,
        code: 'FORBIDDEN',
        message: `Niveau hiérarchique insuffisant (requis <= ${input.minRequiredRoleLevel}, actuel ${actorRoleLevel}).`,
      };
    }

    // 4. Snapshot immuable de l'acteur (actorName / actorEmail)
    const client = await clerkClient();
    const clerkUser = await client.users.getUser(userId);
    const fullName =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      clerkUser.username ||
      null;
    const primaryEmail =
      clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)?.emailAddress ??
      clerkUser.emailAddresses[0]?.emailAddress ??
      null;

    // 5. Contexte requête + écriture transactionnelle dans AuditOutbox
    const hdrs = await headers();
    const reqCtx = extractRequestContext(hdrs);

    const outboxRow = await prisma.$transaction(async (tx) => {
      // Vérification optionnelle du catalogue si l'événement existe
      const eventCatalog = await tx.auditEventType.findUnique({
        where: { event: input.eventType },
        select: { severity: true, minRoleLevelView: true },
      });

      const effectiveSeverity =
        (eventCatalog?.severity as z.infer<typeof SeverityEnum> | undefined) ?? input.severity;

      return enqueueAuditEvent(tx, {
        eventType: input.eventType,
        schemaVersion: 1,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        userId: input.targetUserId ?? userId,
        actorId: userId,
        actorType: roleName,
        actorName: fullName ?? undefined,
        actorEmail: primaryEmail ?? undefined,
        impersonatedBy: claimsMeta.impersonatedBy,
        roleLevel: actorRoleLevel,
        severity: effectiveSeverity,
        status: input.status,
        oldValue: input.oldValue,
        newValue: input.newValue,
        metadata: {
          ...(input.metadata ?? {}),
          reason: input.reason ?? null,
          catalogMinRoleLevelView: eventCatalog?.minRoleLevelView ?? null,
        },
        payload: input.payload,
        requestContext: {
          ...reqCtx,
          sessionId: sessionId ?? undefined,
          traceId: input.traceId ?? reqCtx.traceId,
          correlationId: input.correlationId ?? reqCtx.correlationId,
        },
      });
    });

    return {
      ok: true,
      outboxId: outboxRow.id,
      eventId: outboxRow.eventId,
    };
  } catch (error) {
    console.error('[recordAuditEventAction]', error);
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      message: 'Échec de l’enregistrement de l’événement d’audit.',
    };
  }
}
