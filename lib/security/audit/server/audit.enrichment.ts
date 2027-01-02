import "server-only";

import { headers } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/prisma/db";
import { ROLE_LEVELS } from "../../../audit/audit.constants";

// ============================================
// AUDIT EVENT ENRICHMENT
// ============================================

export interface EnrichmentContext {
  userId?: string | null;
  actorId?: string | null;
  actorType?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  impersonatedBy?: string | null;
  roleLevel?: number | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  sessionId?: string | null;
  traceId?: string | null;
  correlationId?: string | null;
  requestPath?: string | null;
  requestMethod?: string | null;
  browser?: string | null;
  os?: string | null;
  device?: string | null;
}

export function parseUserAgent(ua: string | null | undefined): { browser: string | null; os: string | null; device: string | null } {
  if (!ua) return { browser: null, os: null, device: null };
  let browser: string | null = null;
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/firefox\//i.test(ua)) browser = "Firefox";
  else if (/chrome\//i.test(ua) && !/chromium/i.test(ua)) browser = "Chrome";
  else if (/safari\//i.test(ua) && /version\//i.test(ua)) browser = "Safari";
  else if (/curl\//i.test(ua)) browser = "cURL";

  let os: string | null = null;
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/mac os x/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let device: string | null = null;
  if (/bot|crawl|spider|slurp/i.test(ua)) device = "Bot";
  else if (/mobile|iphone|ipod|android.*mobile/i.test(ua)) device = "Mobile";
  else if (/ipad|tablet|android(?!.*mobile)/i.test(ua)) device = "Tablet";
  else if (browser || os) device = "Desktop";

  return { browser, os, device };
}

export function normalizeActorType(value: string | null | undefined, fallbackActorId?: string | null): string {
  const v = (value ?? "").trim().toLowerCase();
  switch (v) {
    case "user":
      return "user";
    case "admin":
      return "admin";
    case "system":
      return "system";
    case "webhook":
      return "webhook";
    case "api":
      return "api";
    case "service_account":
      return "service_account";
    case "anonymous":
      return "anonymous";
    case "super_admin":
      return "admin";
    default:
      return fallbackActorId ? "user" : "anonymous";
  }
}

/**
 * Enrichit un événement avec le contexte explicite fourni (prioritaire) puis,
 * si l'appel a lieu dans une requête HTTP, les en-têtes de requête et la session Clerk.
 * Ne bloque jamais l'audit en cas d'échec de lookup ou hors contexte requête.
 */
export async function enrichAuditEvent(
  input: Record<string, unknown>,
  context: EnrichmentContext = {},
): Promise<Record<string, unknown>> {
  const enriched: Record<string, unknown> = { ...input };

  const h = await headers().catch(() => null);
  const isSystemActor =
    context.actorType === "system" ||
    context.actorType === "webhook" ||
    context.actorType === "service_account" ||
    input.actorType === "system" ||
    input.actorType === "webhook" ||
    input.actorType === "service_account";

  // 1. Contexte requête HTTP (uniquement si non fourni explicitement et hors acteur technique pur)
  if (!isSystemActor || context.ipAddress) {
    const ua = (input.userAgent as string | undefined) ?? context.userAgent ?? h?.get("user-agent") ?? undefined;
    const parsedUa = parseUserAgent(ua);

    if (!input.ipAddress && !context.ipAddress && h) {
      const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
      const realIp = h.get("x-real-ip")?.trim();
      enriched.ipAddress = (forwarded || realIp || null)?.slice(0, 45) ?? null;
    } else if (!input.ipAddress && context.ipAddress) {
      enriched.ipAddress = context.ipAddress.slice(0, 45);
    }

    if (!input.userAgent && !enriched.userAgent && ua) enriched.userAgent = ua.slice(0, 2000);
    if (!input.browser) enriched.browser = context.browser ?? parsedUa.browser;
    if (!input.os) enriched.os = context.os ?? parsedUa.os;
    if (!input.device) enriched.device = context.device ?? parsedUa.device;

    if (!input.requestPath) {
      const referer = h?.get("referer");
      let path: string | null = h?.get("x-pathname") ?? null;
      if (!path && referer) {
        try {
          path = new URL(referer).pathname;
        } catch {
          path = null;
        }
      }
      enriched.requestPath = typeof path === "string" ? path.slice(0, 500) : null;
    }
    if (!input.requestMethod) {
      enriched.requestMethod = context.requestMethod ?? h?.get("x-http-method") ?? null;
    }
  }

  // 2. Identifiants de corrélation / traçabilité
  if (!input.traceId || !enriched.traceId) {
    const traceparent = h?.get("traceparent");
    const headerTrace = h?.get("x-trace-id") ?? traceparent?.split("-")[1] ?? null;
    const traceId = [context.traceId, input.traceId, headerTrace].find(
      (value): value is string => typeof value === "string" && value.length > 0,
    );
    enriched.traceId = traceId?.slice(0, 120) ?? null;
  }
  if (!input.correlationId) {
    enriched.correlationId =
      context.correlationId ?? h?.get("x-correlation-id") ?? h?.get("x-request-id") ?? null;
  }

  if (context.sessionId && !input.sessionId) enriched.sessionId = context.sessionId;

  // 3. Acteur explicite
  for (const key of ["actorId", "userId", "actorName", "actorEmail", "impersonatedBy"] as const) {
    if (context[key] != null && (input[key] === undefined || input[key] === null || input[key] === "")) {
      enriched[key] = context[key];
    }
  }
  if (context.roleLevel != null && input.roleLevel == null) enriched.roleLevel = context.roleLevel;

  // 4. Résolution de session Courante si l'appelant n'a pas fourni d'acteur
  const needSessionActor = !enriched.actorId && !isSystemActor;
  if (needSessionActor) {
    try {
      const { userId: clerkUserId, sessionId } = await auth();
      if (clerkUserId) {
        const user = await db.orm.public.User.where({ clerkId: clerkUserId }).first();
        if (user) {
          enriched.actorId = user.id;
          if (!enriched.userId) enriched.userId = user.id;
          enriched.actorName = enriched.actorName ?? user.name ?? user.username ?? null;
          enriched.actorEmail = enriched.actorEmail ?? user.email ?? null;
          if (!context.roleLevel && input.roleLevel == null) {
            enriched.roleLevel = ROLE_LEVELS[user.role] ?? 7;
          }
          if (!context.actorType && !input.actorType) {
            const lvl = (enriched.roleLevel as number) ?? 7;
            enriched.actorType = lvl <= 2 ? "admin" : "user";
          }
        }
        if (!context.sessionId && sessionId) enriched.sessionId = sessionId;
      }
    } catch {
      // Hors requête authentifiée : on conserve les valeurs fournies ou anonymes.
    }
  }

  // 5. Résolution de l'identité (nom, email, rôle) depuis l'UUID DB userId/actorId si manquante
  const candidateDbUserId =
    (typeof enriched.userId === "string" && enriched.userId && !enriched.userId.startsWith("user_") ? enriched.userId : null) ??
    (typeof enriched.actorId === "string" && /^[0-9a-f-]{36}$/i.test(enriched.actorId) ? enriched.actorId : null);

  if (candidateDbUserId && (!enriched.actorName || !enriched.actorEmail || input.roleLevel == null)) {
    try {
      const user = await db.orm.public.User.where({ id: candidateDbUserId }).first();
      if (user) {
        if (!enriched.actorName) enriched.actorName = user.name ?? user.username ?? null;
        if (!enriched.actorEmail) enriched.actorEmail = user.email ?? null;
        if (input.roleLevel == null && context.roleLevel == null) enriched.roleLevel = ROLE_LEVELS[user.role] ?? 7;
      }
    } catch {
      // Lookup non bloquant
    }
  }

  // 6. Normalisations finales
  if (!enriched.actorId && enriched.userId) enriched.actorId = enriched.userId;
  if (enriched.userId === undefined || enriched.userId === null) {
    if (!isSystemActor && enriched.actorId && !String(enriched.actorId).includes(":")) {
      enriched.userId = enriched.actorId;
    } else {
      enriched.userId = null;
    }
  }
  enriched.roleLevel =
    typeof enriched.roleLevel === "number" && Number.isFinite(enriched.roleLevel)
      ? Math.min(8, Math.max(0, Math.floor(enriched.roleLevel)))
      : 0;
  enriched.actorType = normalizeActorType(enriched.actorType as string, enriched.actorId as string | null);

  return enriched;
}
