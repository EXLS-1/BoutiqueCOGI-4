import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require("@next/env") as typeof import("@next/env");

loadEnvConfig(process.cwd());

export const PAGE_SIZE = 1000;
export const MAX_PAGES = 10000;

export type UserRole = "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "SUPERVISOR" | "TEAM_LEADER" | "AGENT" | "USER";

export function getBaseConfig() {
  const databaseUrl = process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();
  const clerkSecretKey = process.env.CLERK_SECRET_KEY?.trim();
  const missing = [
    !databaseUrl && "DIRECT_URL (ou DATABASE_URL)",
    !clerkSecretKey && "CLERK_SECRET_KEY",
  ].filter((key): key is string => typeof key === "string");

  if (missing.length > 0) {
    throw new Error(`Variables d'environnement manquantes : ${missing.join(", ")}`);
  }

  const databaseConnection = new URL(databaseUrl!);
  if (!databaseConnection.searchParams.has("sslmode")) {
    databaseConnection.searchParams.set("sslmode", "verify-full");
  }
  const rootCertificate = join(process.cwd(), "prod-ca-2021.crt");
  if (
    !databaseConnection.searchParams.has("sslrootcert") &&
    existsSync(rootCertificate)
  ) {
    databaseConnection.searchParams.set("sslrootcert", "./prod-ca-2021.crt");
  }

  return {
    databaseUrl: databaseConnection.toString(),
    clerkSecretKey: clerkSecretKey!,
  };
}

export function getSupabaseConfig() {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const missing = [
    !supabaseUrl && "SUPABASE_URL",
    !serviceRoleKey && "SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY)",
  ].filter((key): key is string => typeof key === "string");

  if (missing.length > 0) {
    throw new Error(`Variables d'environnement manquantes : ${missing.join(", ")}`);
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(supabaseUrl!);
  } catch {
    throw new Error("SUPABASE_URL doit être une URL valide.");
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost") {
    throw new Error("SUPABASE_URL doit utiliser HTTPS.");
  }

  return { supabaseUrl: parsedUrl, serviceRoleKey: serviceRoleKey! };
}
