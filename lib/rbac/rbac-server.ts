import "server-only";

import { currentUser } from "@clerk/nextjs/server";

/**
 * Récupère l'utilisateur courant depuis Clerk avec son niveau de rôle.
 * Les constantes et fonctions RBAC partagées restent dans `rbac.ts`.
 */
export async function getCurrentUserWithRole() {
  try {
    const clerkUser = await currentUser();

    if (clerkUser?.id) {
      const level =
        ((clerkUser.publicMetadata as { custom?: { roleLevel?: number } })?.custom
          ?.roleLevel ??
          (clerkUser.privateMetadata as { custom?: { roleLevel?: number } })?.custom
            ?.roleLevel) ??
        7;

      return {
        user: {
          id: clerkUser.id,
          level,
        },
      };
    }
  } catch (error) {
    console.error("[rbac] Erreur:", error);
  }

  return null;
}
