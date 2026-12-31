// lib/security/audit/server/audit.redaction.ts

// ============================================
// AUDIT DATA REDACTION
// ============================================

import { REDACTED_FIELDS } from "../domain/audit.types";

const REDACTED_VALUE = "[REDACTED]";

export function redactSensitiveData(data: unknown, depth: number = 0): unknown {
  if (depth > 10) return "[DEPTH_LIMIT]";
  if (data === null || data === undefined) return data;

  if (Array.isArray(data)) {
    return data.map(item => redactSensitiveData(item, depth + 1));
  }

  if (typeof data === "object") {
    const redacted: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      const isRedacted = REDACTED_FIELDS.some(field =>
        key.toLowerCase().includes(field.toLowerCase())
      );
      if (isRedacted) {
        redacted[key] = REDACTED_VALUE;
      } else if (typeof value === "object" && value !== null) {
        redacted[key] = redactSensitiveData(value, depth + 1);
      } else {
        redacted[key] = value;
      }
    }
    return redacted;
  }

  return data;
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