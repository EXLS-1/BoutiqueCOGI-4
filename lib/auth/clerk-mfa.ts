// lib/auth/clerk-mfa.ts

export function hasClerkSecondFactor(sessionClaims: unknown): boolean {
  if (!sessionClaims || typeof sessionClaims !== "object") return false;

  const claims = sessionClaims as Record<string, unknown>;
  const factorVerificationAge = claims.fva;
  if (!Array.isArray(factorVerificationAge) || factorVerificationAge.length < 2) {
    return false;
  }

  const secondFactorAge = factorVerificationAge[1];
  return (
    typeof secondFactorAge === "number" &&
    Number.isFinite(secondFactorAge) &&
    secondFactorAge >= 0
  );
}

export function isClerkMfaEnabled(): boolean {
  // Return false if CLERK_MFA_ENABLED is not explicitly "true"
  // This allows the application to bypass MFA enforcement when the env var is "false"
  // Note: This only affects application-level guards, not Clerk's platform-level MFA
  return process.env.CLERK_MFA_ENABLED === "true";
}

export function requiresClerkSecondFactor(roleLevel: number): boolean {
  return Number.isInteger(roleLevel) && roleLevel >= 1 && roleLevel <= 6;
}
