"use server";

import { revalidatePath } from "next/cache";
import { actionRequireAuth } from "@/lib/auth/server";
import { db } from "@/prisma/db";
import { enqueueAuditEvent } from "@/lib/security/audit/outbox/outbox.service";
import {
  assertAdminPinForAction,
  getPinInfo,
  isValidPinFormat,
  setAdminPin,
  type PinPublicInfo,
} from "./admin-pin";

export type PinInfo = PinPublicInfo;

export type PinActionResult = {
  success: boolean;
  error?: string;
};

const PIN_FORMAT_ERROR_MESSAGE =
  "Le PIN doit contenir 8 à 64 caractères imprimables, avec au moins un caractère alphanumérique et un caractère spécial.";

async function writePinConfigAudit(
  userId: string,
  roleLevel: number,
  status: "ATTEMPT" | "FAILURE",
): Promise<void> {
  await db.transaction((tx) => enqueueAuditEvent(tx, {
    eventType: "USER_STEP_UP_PIN_CHANGE",
    userId,
    actorId: userId,
    actorType: "user",
    roleLevel,
    action: "USER_STEP_UP_PIN_CHANGE",
    entity: "SECURITY",
    entityId: userId,
    severity: "WARNING",
    details: "Modification du PIN individuel demandée.",
    metadata: { auditResult: status },
    status: status === "FAILURE" ? "FAILED" : "PENDING",
  }));
}

export async function createOrUpdatePinAction(
  pin: string,
  currentPin?: string,
): Promise<PinActionResult> {
  try {
    return await actionRequireAuth(async (context) => {
      if (!isValidPinFormat(pin)) {
        return { success: false, error: PIN_FORMAT_ERROR_MESSAGE };
      }

      const currentInfo = await getPinInfo(context.user.id);
      if (currentInfo.configured) {
        if (!currentPin) {
          return {
            success: false,
            error: "Saisissez votre PIN actuel pour le modifier.",
          };
        }
        await assertAdminPinForAction(
          context.user.id,
          context.level,
          currentPin,
          "security:pin:manage",
        );
      }

      await writePinConfigAudit(context.user.id, context.level, "ATTEMPT");
      let result: Awaited<ReturnType<typeof setAdminPin>>;
      try {
        result = await setAdminPin(context.user.id, context.level, pin);
      } catch (error) {
        try {
          await writePinConfigAudit(context.user.id, context.level, "FAILURE");
        } catch (auditError) {
          console.error("[USER_STEP_UP_PIN_FAILURE_AUDIT_ERROR]", auditError);
        }
        throw error;
      }
      if (!result.success) {
        await writePinConfigAudit(context.user.id, context.level, "FAILURE");
        return { success: false, error: PIN_FORMAT_ERROR_MESSAGE };
      }

      revalidatePath("/profile/security/pin");
      revalidatePath("/roles/admin/admin-security/pin");
      return { success: true };
    });
  } catch (error) {
    console.error("[USER_STEP_UP_PIN_CHANGE_ERROR]", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de l'enregistrement du PIN.",
    };
  }
}

export async function getPinInfoAction(): Promise<PinInfo | null> {
  try {
    return await actionRequireAuth((context) => getPinInfo(context.user.id));
  } catch (error) {
    console.error("[USER_STEP_UP_PIN_INFO_ERROR]", error);
    return null;
  }
}
