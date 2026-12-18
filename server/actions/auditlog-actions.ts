"use server";

import { resolveAuthContext } from "@/lib/auth/server";
import { PERMISSIONS } from "@/lib/rbac/rbac-permissions";
import type { AuditLogQuery, AuditLogsPageResult } from "@/lib/audit/auditlog-types";
import { getAuditLogs } from "@/server/service/auditlog-service";

/** Requête serveur sécurisée utilisée par le navigateur pour filtrer les audits. */
export async function getAuditLogsForViewer(
  query: AuditLogQuery = {},
): Promise<AuditLogsPageResult> {
  const context = await resolveAuthContext();

  if (!context) {
    throw new Error("Authentification requise pour consulter les journaux d’audit.");
  }

  const auditReadPermission = PERMISSIONS["system:audit_read"].code;
  if (!context.permissions.has(auditReadPermission)) {
    throw new Error("Accès refusé aux journaux d’audit.");
  }

  return getAuditLogs(query);
}
