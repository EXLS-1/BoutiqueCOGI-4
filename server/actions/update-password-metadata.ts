// server/actions/update-password-metadata.ts

'use server';

import { db } from '@/prisma/db';
import { auth } from '@clerk/nextjs/server';

export async function recordPasswordChange() {
  const { userId } = await auth();
  if (!userId) throw new Error('Non authentifié');

  const user = await db.orm.public.User
    .where({ clerkId: userId })
    .select("id")
    .first();
  if (!user) throw new Error('Profil utilisateur introuvable');

  const security = await db.orm.public.UserSecurity
    .where({ userId: user.id })
    .select("id")
    .first();

  if (security) {
    await db.orm.public.UserSecurity.where({ id: security.id }).update({
      passwordChangedAt: new Date(),
    });
    return;
  }

  await db.orm.public.UserSecurity.create({
    userId: user.id,
    passwordChangedAt: new Date(),
  });
}
