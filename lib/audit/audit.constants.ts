// lib/audit/constants.ts
// ============================================
// AUDIT DOMAIN CONSTANTS
// ============================================
// Fichier pur — aucun accès DB / server-only
// ============================================

// ============================================
// 🔐 IDENTIFIANTS & VERSIONING
// ============================================

/** Identifiant unique du flux d'audit global (EventStore / Stream). */
export const AUDIT_STREAM_ID = "audit-global";

/** Version du schéma de hachage des empreintes d'audit. */
export const AUDIT_HASH_VERSION = 1;

/** Algorithme cryptographique utilisé pour le hachage. */
export const HASH_ALGORITHM = "sha256";

/** Séparateur de domaine pour la canonicalisation des empreintes. */
export const AUDIT_HASH_DOMAIN = "boutiquecogi:audit:sha256:v1";

// ============================================
// 📄 PAGINATION & LIMITES
// ============================================

/** Taille de page par défaut pour les requêtes d'audit. */
export const AUDIT_DEFAULT_PAGE_SIZE = 50;
export const DEFAULT_PAGE_SIZE = AUDIT_DEFAULT_PAGE_SIZE;

/** Taille maximale autorisée par page (protection contre les abus). */
export const AUDIT_MAX_PAGE_SIZE = 500;
export const MAX_PAGE_SIZE = AUDIT_MAX_PAGE_SIZE;

/** Taille de lot pour le traitement par batch. */
export const AUDIT_BATCH_SIZE = 100;

/** Durée de vie du cache d'audit (en secondes). */
export const AUDIT_CACHE_TTL_SECONDS = 60;

// ============================================
// 🗄️ RÉTENTION DES DONNÉES
// ============================================

/** Durée minimale de rétention des logs d'audit (jours). */
export const AUDIT_MIN_RETENTION_DAYS = 7;

/** Durée par défaut de rétention des logs d'audit (1 an). */
export const AUDIT_DEFAULT_RETENTION_DAYS = 365;

/** Durée maximale de rétention des logs d'audit (10 ans). */
export const AUDIT_MAX_RETENTION_DAYS = 3650;

// ============================================
// 🛡️ SÉCURITÉ & SANITIZATION
// ============================================

/** Taille maximale d'un payload (oldValue/newValue) en octets (10 KB). */
export const AUDIT_MAX_PAYLOAD_BYTES = 10_000;

/** Profondeur maximale de récursion pour la rédaction des objets. */
export const MAX_REDACTION_DEPTH = 10;

/** Valeur de remplacement lors de la rédaction des champs sensibles. */
export const REDACTED_VALUE = "[REDACTED]";

/**
 * Champs sensibles à sanitizer automatiquement dans les payloads d'audit.
 * @remarks Liste exhaustive — toute modification doit être revue par l'équipe sécurité.
 */
export const AUDIT_SANITIZE_FIELDS = [
  "password",
  "passwordHash",
  "token",
  "accessToken",
  "refreshToken",
  "idToken",
  "authorization",
  "cookie",
  "secret",
  "apiKey",
  "privateKey",
  "backupCode",
  "verificationCode",
  "otp",
  "creditCard",
  "cardNumber",
  "cvv",
  "bankAccount",
] as const;

export type AuditSanitizeField = (typeof AUDIT_SANITIZE_FIELDS)[number];

// ============================================
// 📦 OUTBOX PATTERN
// ============================================

/** Nombre maximum de tentatives de traitement pour l'outbox. */
export const OUTBOX_MAX_ATTEMPTS = 8;

/** Délai initial avant la première relance (ms). */
export const OUTBOX_INITIAL_BACKOFF_MS = 5_000;

/** Délai maximal entre deux tentatives (1 heure). */
export const OUTBOX_MAX_BACKOFF_MS = 3_600_000;

/** Durée de verrouillage par défaut d'un événement outbox (secondes). */
export const OUTBOX_DEFAULT_LOCK_SECONDS = 60;

/** Taille de lot par défaut pour le traitement outbox. */
export const OUTBOX_DEFAULT_BATCH_SIZE = 50;

/** Taille maximale d'un lot outbox. */
export const OUTBOX_MAX_BATCH_SIZE = 200;

/** Durée de rétention des événements outbox traités (heures). */
export const OUTBOX_PROCESSED_RETENTION_HOURS = 72;

/** Taille maximale d'un payload outbox en octets (64 KB). */
export const OUTBOX_MAX_PAYLOAD_BYTES = 64 * 1024;

// ============================================
// ✅ APPROBATIONS (WORKFLOW)
// ============================================

/** Durée de vie d'un token d'approbation (minutes). */
export const APPROVAL_TOKEN_TTL_MINUTES = 60;

/** Durée de vie d'une demande d'approbation (24 heures). */
export const APPROVAL_REQUEST_TTL_MINUTES = 1_440;

/**
 * Statuts possibles d'une demande d'approbation.
 * @remarks Ordre logique du workflow : REQUESTED → PENDING → APPROVED → EXECUTING → COMPLETED
 */
export const APPROVAL_STATUSES = [
  "REQUESTED",
  "PENDING",
  "APPROVED",
  "EXECUTING",
  "COMPLETED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
] as const;

export type AuditApprovalStatusCode = (typeof APPROVAL_STATUSES)[number];

// ============================================
// 📊 SÉVÉRITÉS & STATUTS
// ============================================

/** Niveaux de sévérité d'un événement d'audit (ordre croissant). */
export const AUDIT_SEVERITIES = [
  "INFO",
  "LOW",
  "WARNING",
  "ERROR",
  "CRITICAL",
] as const;

export type AuditSeverity = (typeof AUDIT_SEVERITIES)[number];

/** Ordre numérique des sévérités (pour tri et comparaison). */
export const SEVERITY_ORDER: Record<AuditSeverity, number> = {
  INFO: 0,
  LOW: 1,
  WARNING: 2,
  ERROR: 3,
  CRITICAL: 4,
};

/** Statuts d'exécution d'un événement d'audit. */
export const AUDIT_STATUSES = ["SUCCESS", "FAILED", "PENDING"] as const;

export type AuditStatus = (typeof AUDIT_STATUSES)[number];

// ============================================
// 👥 ACTEURS & RÔLES
// ============================================

/** Types d'acteurs pouvant déclencher un événement d'audit. */
export const AUDIT_ACTOR_TYPES = [
  "user",
  "admin",
  "system",
  "webhook",
  "api",
  "service_account",
  "anonymous",
] as const;

export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];

/**
 * Rôles de la plateforme (alignés sur native_enum Role du contrat Prisma).
 * @remarks Ordre hiérarchique : 1 = plus haut privilège.
 */
export const AUDIT_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "MANAGER",
  "SUPERVISOR",
  "TEAM_LEADER",
  "AGENT",
  "USER",
  "GUEST",
] as const;

export type AuditRole = (typeof AUDIT_ROLES)[number];

/**
 * Niveaux hiérarchiques des rôles.
 * @remarks 1 = SUPER_ADMIN (plus haut), 8 = GUEST (plus bas).
 */
export const ROLE_LEVELS: Record<AuditRole, number> = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  MANAGER: 3,
  SUPERVISOR: 4,
  TEAM_LEADER: 5,
  AGENT: 6,
  USER: 7,
  GUEST: 8,
};

// ============================================
// 🔒 INTÉGRITÉ
// ============================================

/** Taille de lot pour les vérifications d'intégrité des hashes. */
export const INTEGRITY_BATCH_SIZE = 1_000;
