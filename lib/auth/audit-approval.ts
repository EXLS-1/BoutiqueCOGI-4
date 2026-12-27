"use server";

import { z } from "zod";
import { actionRequireAuth } from "@/lib/auth/server";
import { canManageRole, ROLE_LEVELS, type Role } from "@/lib/rbac/rbac";
import { generateUUIDv7 } from "@/lib/utils/uuid";
import { db } from "@/prisma/db";

const requestSchema = z.object({
  targetRole: z.string().min(1),
  reason: z.string().trim().min(8).max(1000),
});

export async function requestAuditApproval(
  targetRoleInput: Role,
  reasonInput: string,
): Promise<
  | { success: true; requestId: string; message: string }
  | { success: false; error: string }
> {
  const parsed = requestSchema.safeParse({
    targetRole: targetRoleInput,
    reason: reasonInput,
  });
  if (!parsed.success || !(parsed.data.targetRole in ROLE_LEVELS)) {
    return { success: false, error: "Le rôle ou le motif de la demande est invalide." };
  }

  return actionRequireAuth(async ({ user, level }) => {
    const targetRole = parsed.data.targetRole as Role;
    if (!canManageRole(user.role, targetRole)) {
      return {
        success: false,
        error: "Vous ne pouvez pas demander un mode d'audit pour ce rôle.",
      };
    }

    const requestId = generateUUIDv7();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await db.orm.public.AuditApprovalRequest.create({
      id: requestId,
      requesterId: user.id,
      requesterRole: user.role,
      requesterLevel: level,
      targetRole,
      targetLevel: ROLE_LEVELS[targetRole],
      reason: parsed.data.reason,
      status: "PENDING",
      expiresAt,
    });

    return {
      success: true,
      requestId,
      message: "Votre demande d'approbation a été envoyée.",
    };
  });
}
