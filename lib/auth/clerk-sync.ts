// lib/auth/clerk-sync.ts
import { db } from "@/prisma/db";
import { ROLES, tryParseRole, type Role } from "@/lib/rbac/rbac";

export interface SyncedUserDTO {
  id: string;
  clerkId: string | null;
  avatar: string;
  name: string;
  email: string;
  role: Role;
  prenom: string;
  nom: string;
  postnom: string;
  adresse1: string;
  adresse2: string;
}

interface DbUserRow {
  id: string;
  clerkId: string | null;
  email: string;
  name: string | null;
  image: string | null;
  role: string;
  emailVerified: boolean;
}

export function splitFullName(fullName: string | null | undefined): {
  prenom: string;
  nom: string;
} {
  const cleaned = (fullName ?? "").trim();
  if (!cleaned) return { prenom: "", nom: "" };
  const [prenom = "", ...rest] = cleaned.split(/\s+/);
  return { prenom, nom: rest.join(" ") };
}

export function toSyncedUserDTO(
  dbUser: Pick<DbUserRow, "id" | "clerkId" | "email" | "name" | "image" | "role">,
  fallback?: { avatar?: string; name?: string }
): SyncedUserDTO {
  const role = tryParseRole(dbUser.role) ?? ROLES.USER;
  const displayName = (dbUser.name ?? fallback?.name ?? dbUser.email).trim();
  const { prenom, nom } = splitFullName(displayName);

  return {
    id: dbUser.id,
    clerkId: dbUser.clerkId,
    avatar: dbUser.image ?? fallback?.avatar ?? "",
    name: displayName,
    email: dbUser.email,
    role,
    prenom,
    nom,
    postnom: "",
    adresse1: "",
    adresse2: "",
  };
}

export async function findUserByClerkId(clerkId: string): Promise<DbUserRow | null> {
  const user = await db.users.findUnique({
    where: { clerkId },
  });
  return (user as DbUserRow | null) ?? null;
}

export async function upsertUserFromClerk(params: {
  clerkId: string;
  email: string;
  name: string;
  avatar: string;
  emailVerified?: boolean;
}): Promise<SyncedUserDTO> {
  const existingByClerk = await findUserByClerkId(params.clerkId);

  if (existingByClerk) {
    const updated = await db.users.update({
      where: { id: existingByClerk.id },
      data: {
        email: params.email || existingByClerk.email,
        name: existingByClerk.name || params.name,
        image: existingByClerk.image || params.avatar || null,
        emailVerified: params.emailVerified ?? existingByClerk.emailVerified,
      },
    });
    return toSyncedUserDTO(updated as DbUserRow);
  }

  if (params.email) {
    const existingByEmail = (await db.users.findUnique({
      where: { email: params.email },
    })) as DbUserRow | null;

    if (existingByEmail) {
      const linked = await db.users.update({
        where: { id: existingByEmail.id },
        data: {
          clerkId: params.clerkId,
          name: existingByEmail.name || params.name,
          image: existingByEmail.image || params.avatar || null,
          emailVerified: params.emailVerified ?? existingByEmail.emailVerified,
        },
      });
      return toSyncedUserDTO(linked as DbUserRow);
    }
  }

  const created = await db.users.create({
    data: {
      clerkId: params.clerkId,
      email: params.email,
      name: params.name,
      image: params.avatar || null,
      emailVerified: params.emailVerified ?? false,
      role: ROLES.USER,
    },
  });

  return toSyncedUserDTO(created as DbUserRow);
}

export async function updateUserNameInDb(
  clerkId: string,
  name: string
): Promise<SyncedUserDTO | null> {
  const existing = await findUserByClerkId(clerkId);
  if (!existing) return null;

  const updated = await db.users.update({
    where: { id: existing.id },
    data: { name },
  });

  return toSyncedUserDTO(updated as DbUserRow);
}

export async function archiveUserByClerkId(clerkId: string): Promise<void> {
  const existing = await findUserByClerkId(clerkId);
  if (!existing) return;

  await db.users.update({
    where: { id: existing.id },
    data: { status: "ARCHIVED" },
  });
}
