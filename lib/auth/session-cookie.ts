// lib/auth/session-cookie.ts

import { getCookieValue } from "@/lib/utils/cookies";

/**
 * Noms de cookies natifs gérés par @clerk/nextjs.
 * Utilisé uniquement pour des vérifications heuristiques légères côté Edge/Headers
 * (la vérification cryptographique réelle est toujours assurée par auth() / clerkMiddleware).
 */
const CLERK_SESSION_COOKIE_NAMES = [
  "__session",
  "__Secure-__session",
  "__client_uat",
  "__Secure-__client_uat",
] as const;

/**
 * Extrait tous les noms de cookies présents dans un en-tête Cookie.
 */
function extractCookieNames(cookieHeader: string): string[] {
  return cookieHeader
    .split(";")
    .map((part) => part.trim().split("=")[0]?.trim() ?? "")
    .filter(Boolean);
}

/**
 * Indique si l'en-tête Cookie contient un marqueur de session Clerk actif
 * (y compris les cookies suffixed multi-instances type `__session_<hash>`).
 */
export function hasSessionCookieHeader(
  cookieHeader: string | null | undefined,
): boolean {
  if (!cookieHeader) return false;

  const cookieNames = extractCookieNames(cookieHeader);

  return cookieNames.some(
    (name) =>
      (CLERK_SESSION_COOKIE_NAMES as readonly string[]).includes(name) ||
      name.startsWith("__session_") ||
      name.startsWith("__Secure-__session_") ||
      name.startsWith("__client_uat_"),
  );
}

/**
 * Récupère le jeton JWT de session Clerk (`__session`) depuis l'en-tête Cookie.
 * Utile uniquement comme clé de corrélation ou diagnostic ; ne jamais valider le JWT manuellement.
 */
export function getSessionTokenFromCookieHeader(
  cookieHeader: string | null | undefined,
): string | null {
  if (!cookieHeader) return null;

  for (const name of ["__session", "__Secure-__session"]) {
    const value = getCookieValue(cookieHeader, name);
    if (value && value.trim().length > 0) {
      return value.trim();
    }
  }

  // Fallback pour les instances Clerk utilisant un suffixe (`__session_<id>`)
  const cookieNames = extractCookieNames(cookieHeader);
  for (const name of cookieNames) {
    if (
      name.startsWith("__session_") ||
      name.startsWith("__Secure-__session_")
    ) {
      const value = getCookieValue(cookieHeader, name);
      if (value && value.trim().length > 0) {
        return value.trim();
      }
    }
  }

  return null;
}
