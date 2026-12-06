// lib/pin/admin-pin.ts

/**
 * Sécurité PIN admin — Source de vérité : variables d'environnement (`ADMIN_PIN`,
 * `ADMIN_PIN_ENABLED`). Aucun secret n'est stocké en base de données : seules
 * les métadonnées (`updatedAt`, `updatedBy`) sont persistées.
 */

import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { createHash, timingSafeEqual } from "node:crypto";
import { generateUUIDv7 } from "@/lib/utils/uuid";
import { upsertEnvFiles } from "./env-file";

/* ------------------------------------------------------------------ */
/*  Constantes                                                         */
/* ------------------------------------------------------------------ */

const PIN_LENGTH = 6;
const PIN_COOKIE_NAME = "admin-pin-verified";
const PIN_COOKIE_MAX_AGE = 300; // 5 minutes
const JWT_CLOCK_TOLERANCE_SEC = 5;

export const ADMIN_PIN_ENTRY_GRACE_SEC = 10;

const PIN_CHARSET_REGEX = /^[A-Za-z0-9!@#$%^&*()_+\-=[\]{};:'?,.<>\/|`~]{6}$/;
const PIN_HAS_ALNUM_REGEX = /[A-Za-z0-9]/;
const PIN_HAS_SPECIAL_REGEX = /[^A-Za-z0-9]/;

const LEGACY_PIN_CONFIG_KEY = "admin.pin.config";
const PIN_META_KEY = "admin.pin.meta";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type PinPublicInfo = {
  enabled: boolean;
  configured: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
};

export type PinWriteResult = {
  success: boolean;
  warning?: string;
};

export type PinMetaRecord = {
  updatedAt: string | null;
  updatedBy: string | null;
};

/**
 * Contrat d'accès aux métadonnées PIN (à brancher sur votre instance Prisma ORM 8).
 */
export interface PinMetaStore {
  readMeta(): Promise<PinMetaRecord>;
  writeMeta(meta: { id: string; updatedAt: string; updatedBy: string }): Promise<void>;
  purgeLegacyPin(): Promise<void>;
}

/* ------------------------------------------------------------------ */
/*  Store par défaut (à connecter à votre client Prisma ORM 8)         */
/* ------------------------------------------------------------------ */

/**
 * Remplacez ou injectez cette implémentation avec votre instance/contract Prisma 8.
 * Exemple avec Prisma :
 *   - lecture  : findUnique({ where: { key: PIN_META_KEY } })
 *   - écriture : upsert({ where: { key: PIN_META_KEY }, update: ..., create: ... })
 *   - purge    : deleteMany({ where: { key: LEGACY_PIN_CONFIG_KEY } })
 */
function createDefaultPinMetaStore(): PinMetaStore {
  const globalForStore = globalThis as typeof globalThis & {
    __adminPinMetaStore?: PinMetaStore;
  };

  if (globalForStore.__adminPinMetaStore) {
    return globalForStore.__adminPinMetaStore;
  }

  return {
    async readMeta() {
      return { updatedAt: null, updatedBy: null };
    },
    async writeMeta() {
      // Connecter à votre modèle SystemConfiguration Prisma ORM 8
    },
    async purgeLegacyPin() {
      // Purger LEGACY_PIN_CONFIG_KEY via votre client Prisma ORM 8
    },
  };
}

let activeMetaStore: PinMetaStore = createDefaultPinMetaStore();

/**
 * Permet d'enregistrer explicitement le store Prisma ORM 8 au démarrage de l'app.
 */
export function registerPinMetaStore(store: PinMetaStore): void {
  activeMetaStore = store;
}

/* ------------------------------------------------------------------ */
/*  Configuration .env                                                 */
/* ------------------------------------------------------------------ */

export function isValidPinFormat(pin: string): boolean {
  return (
    typeof pin === "string" &&
    pin.length === PIN_LENGTH &&
    PIN_CHARSET_REGEX.test(pin) &&
    PIN_HAS_ALNUM_REGEX.test(pin) &&
    PIN_HAS_SPECIAL_REGEX.test(pin)
  );
}

export function getEnvAdminPin(): string | null {
  const raw = process.env.ADMIN_PIN;
  return raw && isValidPinFormat(raw) ? raw : null;
}

function isEnvFlagEnabled(): boolean {
  const raw = (process.env.ADMIN_PIN_ENABLED ?? "false").trim().toLowerCase();
  return raw === "true" || raw === "1";
}

/* ------------------------------------------------------------------ */
/*  Métadonnées                                                        */
/* ------------------------------------------------------------------ */

async function readPinMeta(): Promise<PinMetaRecord> {
  try {
    const record = await activeMetaStore.readMeta();
    return {
      updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : null,
      updatedBy: typeof record.updatedBy === "string" ? record.updatedBy : null,
    };
  } catch (error) {
    console.error(
      "[ADMIN_PIN_META_READ_ERROR] Lecture des métadonnées PIN :",
      error,
    );
    return { updatedAt: null, updatedBy: null };
  }
}

async function writePinMeta(updatedBy: string): Promise<void> {
  const nowIso = new Date().toISOString();
  try {
    await activeMetaStore.writeMeta({
      id: generateUUIDv7(),
      updatedAt: nowIso,
      updatedBy,
    });
  } catch (error) {
    console.error(
      "[ADMIN_PIN_META_WRITE_ERROR] Écriture des métadonnées PIN :",
      error,
    );
  }
}

async function purgeLegacyPinRow(): Promise<void> {
  try {
    await activeMetaStore.purgeLegacyPin();
  } catch (error) {
    console.error(
      "[ADMIN_PIN_LEGACY_PURGE_ERROR] Purge ancienne configuration PIN :",
      error,
    );
  }
}

export { LEGACY_PIN_CONFIG_KEY, PIN_META_KEY };

/* ------------------------------------------------------------------ */
/*  État & Vérification                                                */
/* ------------------------------------------------------------------ */

export async function isPinEnabled(): Promise<boolean> {
  return isEnvFlagEnabled() && getEnvAdminPin() !== null;
}

export async function getPinInfo(): Promise<PinPublicInfo> {
  const configured = getEnvAdminPin() !== null;
  const meta = await readPinMeta();

  return {
    enabled: isEnvFlagEnabled() && configured,
    configured,
    updatedAt: meta.updatedAt,
    updatedBy: meta.updatedBy,
  };
}

function timingSafePinCompare(submitted: string, expected: string): boolean {
  const digestA = createHash("sha256").update(submitted, "utf8").digest();
  const digestB = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(digestA, digestB);
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  if (!isValidPinFormat(pin)) {
    return false;
  }

  const expected = getEnvAdminPin();
  if (!expected || !isEnvFlagEnabled()) {
    return false;
  }

  return timingSafePinCompare(pin, expected);
}

/* ------------------------------------------------------------------ */
/*  Gestion SUPER_ADMIN                                                */
/* ------------------------------------------------------------------ */

export async function setAdminPin(
  pin: string,
  updatedBy: string,
): Promise<PinWriteResult> {
  if (!isValidPinFormat(pin)) {
    return { success: false };
  }

  process.env.ADMIN_PIN = pin;
  process.env.ADMIN_PIN_ENABLED = "true";

  const writtenPin = await upsertEnvFiles("ADMIN_PIN", pin);
  const writtenFlag = await upsertEnvFiles("ADMIN_PIN_ENABLED", "true");

  await purgeLegacyPinRow();
  await writePinMeta(updatedBy);

  if (writtenPin.length === 0 || writtenFlag.length === 0) {
    return {
      success: true,
      warning:
        "PIN actif en mémoire, mais non persisté dans tous les fichiers .env (système de fichiers en lecture seule ou restreint)",
    };
  }

  return { success: true };
}

export async function enableAdminPin(): Promise<PinWriteResult> {
  if (getEnvAdminPin() === null) {
    return { success: false };
  }

  process.env.ADMIN_PIN_ENABLED = "true";
  const written = await upsertEnvFiles("ADMIN_PIN_ENABLED", "true");

  return {
    success: true,
    warning:
      written.length === 0
        ? "Protection activée en mémoire, mais non persistée dans .env"
        : undefined,
  };
}

export async function disableAdminPin(): Promise<PinWriteResult> {
  process.env.ADMIN_PIN_ENABLED = "false";
  const written = await upsertEnvFiles("ADMIN_PIN_ENABLED", "false");

  return {
    success: true,
    warning:
      written.length === 0
        ? "Protection désactivée en mémoire, mais non persistée dans .env"
        : undefined,
  };
}

/* ------------------------------------------------------------------ */
/*  Session PIN (cookie httpOnly signé JWT HS256, 5 min)               */
/* ------------------------------------------------------------------ */

function getPinSecret(): Uint8Array {
  const raw =
    process.env.ADMIN_PIN_COOKIE_SECRET || process.env.CLERK_SECRET_KEY;

  if (!raw || raw.length < 32) {
    throw new Error(
      "[ADMIN_PIN] Secret de signature manquant : définissez ADMIN_PIN_COOKIE_SECRET (>= 32 caractères) dans l'environnement",
    );
  }

  return new TextEncoder().encode(raw);
}

async function verifyPinJwtForUser(
  userId: string,
): Promise<{ valid: boolean; iat: number }> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PIN_COOKIE_NAME)?.value;
  if (!raw) {
    return { valid: false, iat: 0 };
  }

  const { payload } = await jwtVerify(raw, getPinSecret(), {
    clockTolerance: JWT_CLOCK_TOLERANCE_SEC,
  });

  const isValid =
    (payload.type as string | undefined) === "admin-pin-verified" &&
    payload.sub === userId;

  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  return { valid: isValid, iat };
}

export async function isAdminPinVerified(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const { valid } = await verifyPinJwtForUser(userId);
    return valid;
  } catch {
    return false;
  }
}

export async function hasFreshAdminPinEntry(
  userId: string,
): Promise<boolean> {
  if (!userId) return false;
  try {
    const { valid, iat } = await verifyPinJwtForUser(userId);
    if (!valid || iat <= 0) return false;
    return Date.now() / 1000 - iat <= ADMIN_PIN_ENTRY_GRACE_SEC;
  } catch {
    return false;
  }
}

export async function markAdminPinVerified(userId: string): Promise<void> {
  const token = await new SignJWT({ type: "admin-pin-verified" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${PIN_COOKIE_MAX_AGE}s`)
    .sign(getPinSecret());

  const cookieStore = await cookies();
  cookieStore.set({
    name: PIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PIN_COOKIE_MAX_AGE,
  });
}

export async function clearAdminPinVerification(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete({
    name: PIN_COOKIE_NAME,
    path: "/",
  });
}
