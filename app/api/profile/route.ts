// app/api/profile/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import {
  findUserByClerkId,
  splitFullName,
  toSyncedUserDTO,
  updateUserNameInDb,
  upsertUserFromClerk,
} from "@/lib/auth/clerk-sync";

const patchProfileSchema = z.object({
  name: z.string().trim().min(1, "Le nom est requis").max(120),
});

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.redirect(new URL("/auth/sign-in", req.url));
  }

  const client = await clerkClient();
  const clerkUser = await client.users.getUser(userId);
  const primaryEmail = clerkUser.primaryEmailAddress?.emailAddress ?? "";
  const clerkFullName =
    clerkUser.fullName?.trim() ||
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    primaryEmail;

  let dbUser = await findUserByClerkId(userId);

  if (!dbUser) {
    const synced = await upsertUserFromClerk({
      clerkId: userId,
      email: primaryEmail,
      name: clerkFullName,
      avatar: clerkUser.imageUrl ?? "",
      emailVerified:
        clerkUser.primaryEmailAddress?.verification?.status === "verified",
    });
    return NextResponse.json({ user: synced }, { status: 200 });
  }

  return NextResponse.json(
    {
      user: toSyncedUserDTO(dbUser, {
        avatar: clerkUser.imageUrl ?? "",
        name: clerkFullName,
      }),
    },
    { status: 200 }
  );
}

export async function PATCH(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 });
  }

  const parsed = patchProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await updateUserNameInDb(userId, parsed.data.name);
  if (!updated) {
    return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
  }

  const { prenom, nom } = splitFullName(parsed.data.name);
  const client = await clerkClient();
  await client.users.updateUser(userId, {
    firstName: prenom || undefined,
    lastName: nom,
  });

  return NextResponse.json({ user: updated }, { status: 200 });
}
