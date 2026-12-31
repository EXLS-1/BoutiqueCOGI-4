// lib/security/audit/server/audit.enrichment.ts

// ============================================
// AUDIT EVENT ENRICHMENT
// ============================================

export interface EnrichmentContext {
  userId?: string;
  actorId?: string;
  actorType?: string;
  actorName?: string;
  actorEmail?: string;
  impersonatedBy?: string;
  roleLevel?: number;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  traceId?: string;
  correlationId?: string;
  requestPath?: string;
  requestMethod?: string;
  browser?: string;
  os?: string;
  device?: string;
}

export async function enrichAuditEvent(
  input: Record<string, unknown>,
  context: EnrichmentContext
): Promise<Record<string, unknown>> {
  const enriched: Record<string, unknown> = { ...input };

  // Enrich actor information from authenticated user
  if (context.userId && !context.actorId) {
    enriched.actorId = context.userId;
    enriched.actorType = "USER";
  }

  if (context.actorName) enriched.actorName = context.actorName;
  if (context.actorEmail) enriched.actorEmail = context.actorEmail;
  if (context.impersonatedBy) enriched.impersonatedBy = context.impersonatedBy;
  if (context.roleLevel !== undefined) enriched.roleLevel = context.roleLevel;

  // Enrich request context
  if (context.ipAddress) enriched.ipAddress = context.ipAddress;
  if (context.userAgent) enriched.userAgent = context.userAgent;
  if (context.sessionId) enriched.sessionId = context.sessionId;
  if (context.traceId) enriched.traceId = context.traceId;
  if (context.correlationId) enriched.correlationId = context.correlationId;
  if (context.requestPath) enriched.requestPath = context.requestPath;
  if (context.requestMethod) enriched.requestMethod = context.requestMethod;
  if (context.browser) enriched.browser = context.browser;
  if (context.os) enriched.os = context.os;
  if (context.device) enriched.device = context.device;

  // Fetch user details if we have a userId but no name/email
  if (context.userId && (!enriched.actorName || !enriched.actorEmail)) {
    try {
      const db = createClient();
      const user = await db.orm.public.User.findUnique({
        where: { id: context.userId },
      });
      if (user) {
        if (!enriched.actorName) enriched.actorName = user.name || user.username || undefined;
        if (!enriched.actorEmail) enriched.actorEmail = user.email;
        if (!enriched.roleLevel) {
          enriched.roleLevel = getRoleLevel(user.role);
        }
      }
    } catch {
      // User lookup failure should not block audit enrichment
    }
  }

  return enriched;
}

function getRoleLevel(role: string | undefined): number | undefined {
  const levels: Record<string, number> = {
    SUPER_ADMIN: 1,
    ADMIN: 2,
    MANAGER: 3,
    SUPERVISOR: 4,
    TEAM_LEADER: 5,
    AGENT: 6,
    USER: 7,
  };
  return role ? levels[role] : undefined;
}

interface AuditDatabaseClient {
  orm: {
    public: {
      User: {
        findUnique(args: {
          where: { id: string };
        }): Promise<{
          name?: string | null;
          username?: string | null;
          email?: string | null;
          role?: string;
        } | null>;
      };
    };
  };
}

function createClient(): AuditDatabaseClient {
  const scope = globalThis as typeof globalThis & {
    auditDatabaseClient?: AuditDatabaseClient;
    db?: AuditDatabaseClient;
  };
  const client = scope.auditDatabaseClient ?? scope.db;

  if (!client) {
    throw new Error("Database client is not available");
  }

  return client;
}
