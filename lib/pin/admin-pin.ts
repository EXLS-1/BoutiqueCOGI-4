import "server-only";

import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { redisHelpers } from "@/lib/redis/redis";
import { db } from "@/prisma/db";
import { enqueueAuditEvent } from "@/lib/security/audit/outbox/outbox.service";
import { isValidPinFormat } from "./pin-policy";

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS = {
  N: 32_768,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};
const RATE_LIMIT = { windowSeconds: 15 * 60, maxRequests: 5 };

function deriveKey(pin: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pin, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(key);
    });
  });
}

export type PinPublicInfo = {
  configured: boolean;
  enabled: boolean;
};

export type PinWriteResult = {
  success: boolean;
  warning?: string;
};

function isValidPinHash(value: string): boolean {
  const parts = value.split("$");
  return (
    parts.length === 4 &&
    parts[0] === "scrypt" &&
    parts[1] === "v1" &&
    /^[a-f0-9]{32}$/i.test(parts[2]) &&
    /^[a-f0-9]{128}$/i.test(parts[3])
  );
}

async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = await deriveKey(pin, salt);

  return `scrypt$v1$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

export { isValidPinFormat };

async function verifyPinHash(pin: string, storedHash: string): Promise<boolean> {
  if (!isValidPinHash(storedHash)) return false;

  const [, , saltHex, expectedHex] = storedHash.split("$");
  const expected = Buffer.from(expectedHex, "hex");
  const actual = await deriveKey(pin, Buffer.from(saltHex, "hex"));

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function writePinAudit(params: {
  userId: string;
  roleLevel: number;
  action: string;
  status: "ATTEMPT" | "SUCCESS" | "FAILURE";
  purpose?: string;
}): Promise<void> {
  await db.transaction((tx) => enqueueAuditEvent(tx, {
    eventType: params.action,
    userId: params.userId,
    actorId: params.userId,
    actorType: "user",
    roleLevel: params.roleLevel,
    action: params.action,
    entity: "SECURITY",
    entityId: params.userId,
    severity: params.status === "SUCCESS" ? "INFO" : "WARNING",
    details: "Événement de vérification du PIN individuel.",
    metadata: {
      purpose: params.purpose ?? null,
      auditResult: params.status,
    },
    status: params.status === "SUCCESS" ? "SUCCESS" : "FAILED",
  }));
}

export async function getPinInfo(userId: string): Promise<PinPublicInfo> {
  const security = await db.orm.public.UserSecurity.where({ userId })
    .select("adminPinHash")
    .first();
  const configured = Boolean(security?.adminPinHash);
  return { configured, enabled: configured };
}

export async function setAdminPin(
  userId: string,
  roleLevel: number,
  pin: string,
): Promise<PinWriteResult> {
  if (!isValidPinFormat(pin)) return { success: false };

  const adminPinHash = await hashPin(pin);
  await db.transaction(async (tx) => {
    const security = await tx.orm.public.UserSecurity.where({ userId })
      .select("id")
      .first();

    if (security) {
      await tx.orm.public.UserSecurity.where({ id: security.id }).update({
        adminPinHash,
      });
    } else {
      await tx.orm.public.UserSecurity.create({ userId, adminPinHash });
    }

    await enqueueAuditEvent(tx, {
      eventType: "USER_STEP_UP_PIN_CHANGED",
      userId,
      actorId: userId,
      actorType: "user",
      roleLevel,
      action: "USER_STEP_UP_PIN_CHANGED",
      entity: "SECURITY",
      entityId: userId,
      severity: "WARNING",
      details: "PIN individuel de confirmation modifié.",
      metadata: { auditResult: "SUCCESS" },
      status: "SUCCESS",
    });
  });

  return { success: true };
}

export async function assertAdminPinForAction(
  userId: string,
  roleLevel: number,
  pin: string,
  purpose: string,
): Promise<void> {
  const rateLimit = await redisHelpers.rateLimit.check(
    userId,
    "admin-pin-verification",
    RATE_LIMIT,
  );
  if (!rateLimit.allowed) {
    await writePinAudit({
      userId,
      roleLevel,
      action: "USER_STEP_UP_PIN_RATE_LIMITED",
      status: "FAILURE",
      purpose,
    });
    throw new Error("Trop de tentatives de PIN. Réessayez dans quelques minutes.");
  }

  if (!isValidPinFormat(pin)) {
    await writePinAudit({
      userId,
      roleLevel,
      action: "USER_STEP_UP_PIN_REJECTED",
      status: "FAILURE",
      purpose,
    });
    throw new Error("PIN incorrect.");
  }

  const security = await db.orm.public.UserSecurity.where({ userId })
    .select("adminPinHash")
    .first();
  const storedHash = security?.adminPinHash;
  const matches = storedHash ? await verifyPinHash(pin, storedHash) : false;

  await writePinAudit({
    userId,
    roleLevel,
    action: matches ? "USER_STEP_UP_PIN_VERIFIED" : "USER_STEP_UP_PIN_REJECTED",
    status: matches ? "SUCCESS" : "FAILURE",
    purpose,
  });

  if (!matches) {
    if (!storedHash) {
      throw new Error(
        "Configurez votre PIN individuel dans votre espace sécurité avant cette opération.",
      );
    }
    throw new Error("PIN incorrect.");
  }
}
