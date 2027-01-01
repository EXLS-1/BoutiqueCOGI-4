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

type AuditDb = {
  orm: {
    public: {
      AuditLog: {
        create(data: Record<string, unknown>): Promise<unknown>;
      };
    };
  };
};

/**
 * persistCriticalEvent — lane ORM (Prisma ORM 8).
 * Utilise db.orm.public.AuditLog (modèle PascalCase).
 * Les champs nullables acceptent null directement.
 */
async function persistCriticalEvent(entry: AuditLogEntry, db: AuditDb): Promise<void> {
  const payload = {
    rawSeverity: entry.severity,
    actorLevel: entry.actorLevel,
    hash: entry.hash,
    previousHash: entry.previousHash,
    correlationId: entry.correlationId,
    requestPath: entry.requestPath,
    requestMethod: entry.requestMethod,
  };

  await db.orm.public.AuditLog.create({
    id: entry.id,
    createdAt: new Date(entry.timestamp),
    action: entry.eventType,
    entity: entry.targetType ?? null,
    entityId: entry.targetId ?? null,
    userId: entry.actorId,
    actorId: entry.actorId,
    actorType: entry.actorLevel === "GUEST" ? "anonymous" : "user",
    actorEmail: entry.actorEmail,
    roleLevel: levelToNumber(entry.actorLevel),
    ipAddress: entry.ipAddress,
    userAgent: entry.userAgent,
    sessionId: entry.sessionId,
    requestPath: entry.requestPath,
    requestMethod: entry.requestMethod,
    correlationId: entry.correlationId,
    severity: toContractSeverity(entry.severity),
    status: "SUCCESS",
    success: true,
    metadata: entry.metadata,
    payload,
    hash: entry.hash,
    previousHash: entry.previousHash,
  });
}

export { persistCriticalEvent, toContractSeverity, fromContractSeverity, levelToNumber };