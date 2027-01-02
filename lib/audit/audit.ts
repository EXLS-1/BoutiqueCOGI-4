/**
 * lib/security/audits.ts
 * ============================================
 * REFONTAGE: Suppression de toute dépendance @prisma/client
 * et schema.prisma historique. utilisation du nouveau
 * système Rbac et de la lane ORM publique.
 * ============================================
 */

import { type AuditSeverity as Severity, type AuditLogEntry } from "@/lib/audit/audit.types";
import { ROLE_LEVELS } from "@/lib/rbac/rbac";
import { enqueueAuditOutbox } from "@/server/service/audit-outbox-service";

// ⚡ Pas de PrismaClient plus — on accède à la DB via
// l'injection `db` fournie par le contexte server (Accelerate
// ou pgPool). Les types ci‑dessous proviennent du contrat
// signé (contract.json / contract.d.ts) et non plus de
// @prisma/client.

/**
 * Mapping Severity ↔ Enum PostgreSQL natif.
 * Le contrat génère un vrai type enum PG :
 * "INFO" | "LOW" | "WARNING" | "ERROR" | "CRITICAL"
 */
type ContractSeverity = "INFO" | "LOW" | "WARNING" | "ERROR" | "CRITICAL";

function toContractSeverity(sev: Severity): ContractSeverity {
  switch (sev) {
    case "CRITICAL": return "CRITICAL";
    case "ERROR":     return "ERROR";
    case "WARNING":   return "WARNING";
    case "LOW":      return "LOW";
    case "INFO":     return "INFO";
    default:
      throw new Error(`Unsupported severity: ${sev}`);
  }
}

function fromContractSeverity(sev: ContractSeverity): Severity {
  switch (sev) {
    case "CRITICAL": return "CRITICAL";
    case "ERROR":    return "ERROR";
    case "WARNING":  return "WARNING";
    case "LOW":      return "LOW";
    case "INFO":     return "INFO";
  }
}

/**
 * Conversion RBACLevel → entier pour le rôle PostgreSQL.
 * La colonne `roleLevel` stocke un entier ; 0 = GUEST.
 */
function levelToNumber(level: keyof typeof ROLE_LEVELS | "GUEST"): number {
  // ROLE_LEVELS already maps Role to number, so we just look up the level directly
  const levelNum = (ROLE_LEVELS as any)[level];

  return level === "GUEST" ? 8 : (levelNum ?? 8);
}

/**
 * Persist a critical event through the canonical outbox and hash-chain worker.
 */
async function persistCriticalEvent(entry: AuditLogEntry): Promise<void> {
  await enqueueAuditOutbox(entry.id, entry.eventType, {
    createdAt: entry.timestamp.toISOString(),
    action: entry.eventType,
    entity: entry.targetType ?? null,
    entityId: entry.targetId ?? null,
    userId: entry.actorId,
    actorId: entry.actorId,
    actorType: entry.actorLevel === "GUEST" ? "anonymous" : "user",
    actorEmail: entry.actorEmail ?? null,
    roleLevel: levelToNumber(entry.actorLevel),
    ipAddress: entry.ipAddress ?? null,
    userAgent: entry.userAgent ?? null,
    sessionId: entry.sessionId ?? null,
    requestPath: entry.requestPath,
    requestMethod: entry.requestMethod,
    correlationId: entry.correlationId,
    severity: toContractSeverity(entry.severity),
    status: "SUCCESS",
    success: true,
    metadata: entry.metadata,
    details: {
      sourceHash: entry.hash,
      sourcePreviousHash: entry.previousHash,
    },
  });
}

export { persistCriticalEvent, toContractSeverity, fromContractSeverity, levelToNumber };
