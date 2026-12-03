// server/actions/update-password-metadata.ts

'use server';

import { db } from '@/prisma/db';
import { auth } from '@clerk/nextjs/server';

export async function recordPasswordChange() {
  const { userId } = await auth(); // Récupère l'ID Clerk de l'utilisateur connecté
  if (!userId) throw new Error('Non authentifié');

  await db.orm.public.User.where({ clerkId: userId }).update({
    passwordChangedAt: new Date(),
  });
}
