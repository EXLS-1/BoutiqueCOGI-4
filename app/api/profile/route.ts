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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout (${ms}ms) sur ${label}`));
    }, ms);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function logError(context: string, err: unknown) {
  const e = err as { message?: string; code?: string; stack?: string };
  console.error(`[API /api/profile] ${context}:`, {
    message: e?.message ?? String(err),
    code: e?.code,
    stack: e?.stack,
  });
}

export async function GET() {
  try {
    const { userId } = await withTimeout(auth(), 5000, "clerk.auth()");
    if (!userId) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const dbUser = await withTimeout(
      findUserByClerkId(userId),
      7000,
      "findUserByClerkId"
    );

    if (dbUser) {
      return NextResponse.json(
        {
          user: toSyncedUserDTO(dbUser, {
            name: dbUser.name ?? "",
          }),
        },
        { status: 200 }
      );
    }

    // Synchronisation initiale uniquement si l'utilisateur n'existe pas encore en base
    const client = await withTimeout(clerkClient(), 5000, "clerkClient()");
    const clerkUser = await withTimeout(
      client.users.getUser(userId),
      7000,
      "clerk.users.getUser"
    );

    const primaryEmail = clerkUser.primaryEmailAddress?.emailAddress ?? "";
    const clerkFullName =
      clerkUser.fullName?.trim() ||
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
      primaryEmail;

    const synced = await withTimeout(
      upsertUserFromClerk({
        clerkId: userId,
        email: primaryEmail,
        name: clerkFullName,
        avatar: clerkUser.imageUrl ?? "",
        emailVerified:
          clerkUser.primaryEmailAddress?.verification?.status === "verified",
      }),
      7000,
      "upsertUserFromClerk"
    );

    return NextResponse.json({ user: synced }, { status: 200 });
  } catch (err) {
    logError("GET failed", err);
    return NextResponse.json(
      { error: "Erreur interne lors de la récupération du profil" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { userId } = await withTimeout(auth(), 5000, "clerk.auth()");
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

    const updated = await withTimeout(
      updateUserNameInDb(userId, parsed.data.name),
      7000,
      "updateUserNameInDb"
    );

    if (!updated) {
      return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
    }

    // Mise à jour Clerk sans faire planter la réponse si Clerk est lent/temporairement indisponible
    try {
      const { prenom, nom } = splitFullName(parsed.data.name);
      const client = await withTimeout(clerkClient(), 4000, "clerkClient()");
      await withTimeout(
        client.users.updateUser(userId, {
          firstName: prenom || undefined,
          lastName: nom,
        }),
        5000,
        "clerk.users.updateUser"
      );
    } catch (clerkErr) {
      logError("PATCH Clerk sync warning", clerkErr);
    }

    return NextResponse.json({ user: updated }, { status: 200 });
  } catch (err) {
    logError("PATCH failed", err);
    return NextResponse.json(
      { error: "Erreur interne lors de la mise à jour du profil" },
      { status: 500 }
    );
  }
}
