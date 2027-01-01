// ============================================
// AUDIT DATA REDACTION (pur — sans dépendance serveur)
// ============================================

import { REDACTED_FIELDS } from "../../../audit/audit.types";
import { MAX_REDACTION_DEPTH, REDACTED_VALUE } from "../../../audit/audit.constants";

const REDACTED_SET = new Set<string>(REDACTED_FIELDS.map((f) => f.toLowerCase()));
const EXACT_REDACTED = new Set<string>(["pin", "otp", "mfa", "totp", "cvv", "cvc", "ssn", "token", "secret", "cookie", "session"]);

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (EXACT_REDACTED.has(lower)) return true;
  const compact = lower.replace(/[^a-z0-9_]/g, "");
  for (const field of REDACTED_SET) {
    if (compact.includes(field)) return true;
  }
  return false;
}

export function redactSensitiveData(data: unknown, depth: number = 0, ancestors: Set<object> = new Set()): unknown {
  if (depth > MAX_REDACTION_DEPTH) return "[DEPTH_LIMIT]";
  if (data === null || data === undefined) return data;

  if (typeof data === "string") {
    return data.length > 4000 ? `${data.slice(0, 4000)}…[TRUNCATED]` : redactSecretsInText(data);
  }
  if (typeof data === "number" || typeof data === "boolean") return data;
  if (typeof data === "bigint") return data.toString();
  if (typeof data === "function" || typeof data === "symbol") return "[UNSERIALIZABLE]";
  if (data instanceof Date) return Number.isNaN(data.getTime()) ? "[INVALID_DATE]" : data.toISOString();
  if (data instanceof Error) {
    return { name: data.name, message: redactSecretsInText(data.message).slice(0, 2000) };
  }

  if (ancestors.has(data as object)) return "[CIRCULAR_REFERENCE]";
  ancestors.add(data as object);

  try {
    if (Array.isArray(data)) {
      return data.slice(0, 200).map((item) => redactSensitiveData(item, depth + 1, ancestors));
    }
    if (data instanceof Map) {
      const obj: Record<string, unknown> = {};
      for (const [k, v] of Array.from(data.entries()).slice(0, 100)) {
        const key = String(k);
        obj[key] = isSensitiveKey(key) ? REDACTED_VALUE : redactSensitiveData(v, depth + 1, ancestors);
      }
      return obj;
    }
    const redacted: Record<string, unknown> = {};
    let count = 0;
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (count >= 150) {
        redacted.__truncatedKeys = true;
        break;
      }
      redacted[key] = isSensitiveKey(key) ? REDACTED_VALUE : redactSensitiveData(value, depth + 1, ancestors);
      count++;
    }
    return redacted;
  } finally {
    ancestors.delete(data as object);
  }
}

/** Masque les secrets fréquemment présents dans des messages libres ou URL. */
export function redactSecretsInText(text: string): string {
  return text
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b/g, "[REDACTED_JWT]")
    .replace(/([?&](?:access_token|refresh_token|token|api_key|apikey|secret|password)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(password|passwd|token|secret|api[_-]?key|private[_-]?key)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[REDACTED_CARD]");
}

export function redactErrorMessage(error: unknown, maxLength = 2000): string | null {
  if (error === undefined || error === null) return null;
  let msg: string;
  if (error instanceof Error) msg = error.message || error.name;
  else if (typeof error === "string") msg = error;
  else {
    try {
      msg = JSON.stringify(redactSensitiveData(error)) ?? String(error);
    } catch {
      msg = "[UNSERIALIZABLE_ERROR]";
    }
  }
  return redactSecretsInText(msg).slice(0, maxLength);
}

export function redactPayload(payload: unknown): unknown {
  return redactSensitiveData(payload);
}

export function redactMetadata(metadata: unknown): unknown {
  return redactSensitiveData(metadata);
}

export function redactOldNewValues(
  oldValue: unknown,
  newValue: unknown
): { oldValue: unknown; newValue: unknown } {
  return {
    oldValue: redactSensitiveData(oldValue),
    newValue: redactSensitiveData(newValue),
  };
}

/** Masquage partiel d'une IP (minimisation RGPD : 192.168.1.45 -> 192.168.1.*). */
export function maskIpAddress(ip: string | null | undefined): string | null {
  if (!ip) return null;
  if (ip.includes(":")) {
    const parts = ip.split(":");
    return `${parts.slice(0, 3).join(":")}::*`;
  }
  const parts = ip.split(".");
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.*`;
  return "[MASKED]";
}

/** Taille JSON approximative bornée. */
export function serializedSizeBytes(value: unknown): number {
  try {
    return Buffer.byteLength(JSON.stringify(value ?? null), "utf8");
  } catch {
    return 0;
  }
}
