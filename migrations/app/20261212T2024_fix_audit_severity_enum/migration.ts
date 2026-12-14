
// Module server-side uniquement. Fournit des fonctions utilitaires
// pour la gestion des rôles et de l'utilisateur courant.
// Utilise Clerk pour l'authentification et les claims.
// "use server";
import { currentUser } from "@clerk/nextjs/server";

/**
 * Récupère l'utilisateur actuel depuis Clerk avec son niveau de rôle.
 * Utilise les claims personnalisés Clerk pour extraire roleLevel.
 * @returns Objet contenant l'ID utilisateur et son niveau de rôle, ou null
 */
export async function getCurrentUserWithRole() {
  try {
    const clerkUser = await currentUser();

    if (clerkUser && clerkUser.id) {
      const level = (clerkUser.sessionClaims as any)?.custom?.roleLevel;
      return {
        user: {
          id: clerkUser.id,
          level: level ?? 7, // DEFAULT: USER level (7)
        },
      };
    }
  } catch (error) {
    console.error("[rbac] Erreur:", error);
  }
  return null;
}
