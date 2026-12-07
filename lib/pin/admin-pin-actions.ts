// lib/pin/admin-pin-actions.ts

"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import {
  verifyAdminPin,
  markAdminPinVerified,
  isPinEnabled,
  setAdminPin,
  enableAdminPin,
  disableAdminPin,
  getPinInfo,
  clearAdminPinVerification,
  isValidPinFormat,
  type PinPublicInfo,
  type PinWriteResult,
} from "./admin-pin";

export type PinInfo = PinPublicInfo;

export type PinActionResult = {
  success: boolean;
  error?: string;
  warning?: string;
};

export type ClerkRBACSession = {
  userId: string;
  level: number;
};

const PIN_FORMAT_ERROR_MESSAGE =
  "Le PIN doit contenir exactement 6 caractères : au moins un alphanumérique et un caractère spécial";

/* ------------------------------------------------------------------ */
/*  Session & RBAC Clerk                                               */
/* ------------------------------------------------------------------ */

function extractRbacLevel(claims: unknown): number {
  if (!claims || typeof claims !== "object") return 99;

  const record = claims as Record<string, unknown>;
  const metadata =
    (record.metadata as Record<string, unknown> | undefined) ??
    (record.publicMetadata as Record<string, unknown> | undefined) ??
    {};

  if (typeof metadata.rbacLevel === "number") {
    return metadata.rbacLevel;
  }

  const role = typeof metadata.role === "string" ? metadata.role.toUpperCase() : "";
  if (role === "SUPER_ADMIN") return 1;
  if (role === "ADMIN") return 2;

  return 99;
}

async function getClerkRBACSession(): Promise<ClerkRBACSession | null> {
  const { userId, sessionClaims } = await auth();
  if (!userId) {
    return null;
  }

  return {
    userId,
    level: extractRbacLevel(sessionClaims),
  };
}

async function assertSuperAdmin(): Promise<string> {
  const session = await getClerkRBACSession();
  if (!session) {
    throw new Error("UNAUTHENTICATED");
  }
  if (session.level !== 1) {
    throw new Error("FORBIDDEN_NOT_SUPER_ADMIN");
  }
  return session.userId;
}

/* ------------------------------------------------------------------ */
/*  Anti-brute-force                                                   */
/* ------------------------------------------------------------------ */

const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_STORE_SIZE = 500;

type AttemptEntry = { count: number; resetAt: number };
const attemptStore = new Map<string, AttemptEntry>();

function buildAttemptKey(userId: string, ip: string): string {
  return `${userId}|${ip}`;
}

function pruneAttemptStore(now: number): void {
  if (attemptStore.size < MAX_STORE_SIZE) return;
  for (const [key, entry] of attemptStore.entries()) {
    if (entry.resetAt <= now) {
      attemptStore.delete(key);
    }
  }
}

function getRetryAfterSec(key: string): number {
  const now = Date.now();
  const entry = attemptStore.get(key);
  if (!entry) return 0;

  if (entry.resetAt <= now) {
    attemptStore.delete(key);
    return 0;
  }

  if (entry.count >= MAX_ATTEMPTS) {
    return Math.ceil((entry.resetAt - now) / 1000);
  }

  return 0;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  pruneAttemptStore(now);
  const current = attemptStore.get(key);

  if (!current || current.resetAt <= now) {
    attemptStore.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
    return;
  }

  current.count += 1;
}

function clearAttempts(key: string): void {
  attemptStore.delete(key);
}

async function getClientIp(): Promise<string> {
  const headerList = await headers();
  const forwardedFor = headerList.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  return headerList.get("x-real-ip")?.trim() || "unknown";
}

/* ------------------------------------------------------------------ */
/*  Vérification utilisateur                                           */
/* ------------------------------------------------------------------ */

export async function verifyAdminPinAction(
  pin: string,
): Promise<PinActionResult> {
  const session = await getClerkRBACSession();
  if (!session) {
    return { success: false, error: "Session invalide" };
  }

  const key = buildAttemptKey(session.userId, await getClientIp());
  const retryAfterSec = getRetryAfterSec(key);
  if (retryAfterSec > 0) {
    return {
      success: false,
      error: `Trop de tentatives. Réessayez dans ${retryAfterSec} s.`,
    };
  }

  const enabled = await isPinEnabled();
  if (!enabled) {
    return { success: false, error: "PIN désactivé" };
  }

  if (!isValidPinFormat(pin)) {
    return { success: false, error: PIN_FORMAT_ERROR_MESSAGE };
  }

  const isValid = await verifyAdminPin(pin);
  if (!isValid) {
    recordFailedAttempt(key);
    return { success: false, error: "Code PIN incorrect" };
  }

  clearAttempts(key);
  await markAdminPinVerified(session.userId);
  return { success: true };
}

/* ------------------------------------------------------------------ */
/*  Gestion SUPER_ADMIN                                                */
/* ------------------------------------------------------------------ */

export async function createOrUpdatePinAction(
  pin: string,
): Promise<PinActionResult> {
  let userId: string;
  try {
    userId = await assertSuperAdmin();
  } catch {
    return { success: false, error: "Accès réservé au SUPER_ADMIN" };
  }

  if (!isValidPinFormat(pin)) {
    return { success: false, error: PIN_FORMAT_ERROR_MESSAGE };
  }

  try {
    const result: PinWriteResult = await setAdminPin(pin, userId);
    if (!result.success) {
      return { success: false, error: PIN_FORMAT_ERROR_MESSAGE };
    }

    await clearAdminPinVerification();
    revalidatePath("/roles/admin/admin-security/pin");
    return { success: true, warning: result.warning };
  } catch (error) {
    console.error(
      "[ADMIN_PIN_UPSERT_ERROR] Erreur d'enregistrement :",
      error,
    );
    return { success: false, error: "Erreur lors de l'enregistrement du PIN" };
  }
}

export async function getPinInfoAction(): Promise<PinInfo | null> {
  try {
    await assertSuperAdmin();
    return await getPinInfo();
  } catch (error) {
    console.error("[ADMIN_PIN_INFO_ERROR] Lecture état PIN :", error);
    return null;
  }
}

export async function enablePinAction(): Promise<PinActionResult> {
  try {
    await assertSuperAdmin();
  } catch {
    return { success: false, error: "Accès réservé au SUPER_ADMIN" };
  }

  try {
    const info = await getPinInfo();
    if (!info.configured) {
      return {
        success: false,
        error: "Aucun PIN configuré. Créez d'abord un code PIN.",
      };
    }

    const result = await enableAdminPin();
    if (!result.success) {
      return { success: false, error: "Impossible d'activer le PIN" };
    }

    revalidatePath("/admin/settings/pin");
    return { success: true, warning: result.warning };
  } catch (error) {
    console.error("[ADMIN_PIN_ENABLE_ERROR] Erreur d'activation :", error);
    return { success: false, error: "Erreur lors de l'activation du PIN" };
  }
}

export async function disablePinAction(): Promise<PinActionResult> {
  try {
    await assertSuperAdmin();
  } catch {
    return { success: false, error: "Accès réservé au SUPER_ADMIN" };
  }

  try {
    const result = await disableAdminPin();
    if (!result.success) {
      return { success: false, error: "Impossible de désactiver le PIN" };
    }

    await clearAdminPinVerification();
    revalidatePath("/admin/settings/pin");
    return { success: true, warning: result.warning };
  } catch (error) {
    console.error("[ADMIN_PIN_DISABLE_ERROR] Erreur de désactivation :", error);
    return {
      success: false,
      error: "Erreur lors de la désactivation du PIN",
    };
  }
}

export async function invalidatePinSessionAction(): Promise<{
  success: boolean;
}> {
  const session = await getClerkRBACSession();
  if (!session) {
    return { success: false };
  }

  await clearAdminPinVerification();
  return { success: true };
}
