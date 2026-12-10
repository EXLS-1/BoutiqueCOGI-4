"use client";

import { useState } from "react";
import { useClerk } from "@clerk/nextjs";

export default function VerifyTwoFactorPage() {
  const { signOut } = useClerk();
  const [error, setError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const restartSignIn = async () => {
    setIsSigningOut(true);
    setError(null);
    try {
      await signOut({ redirectUrl: "/auth/sign-in" });
    } catch (signOutError) {
      console.error("[MFA_REAUTHENTICATION_ERROR]", signOutError);
      setError(
        "Impossible de relancer la connexion. Réessayez ou contactez un administrateur.",
      );
      setIsSigningOut(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col justify-center gap-5 px-6 py-12">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Vérification multifacteur requise</h1>
        <p className="text-muted-foreground">
          Les rôles privilégiés doivent terminer la vérification 2FA gérée par
          Clerk. Reconnectez-vous pour lancer le défi configuré dans Clerk.
        </p>
        <p className="text-sm text-muted-foreground">
          Si Clerk ne propose aucun second facteur, l’administrateur doit
          activer et imposer la 2FA dans les paramètres Clerk.
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={restartSignIn}
        disabled={isSigningOut}
        className="min-h-11 w-fit rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {isSigningOut ? "Déconnexion…" : "Se déconnecter et se reconnecter"}
      </button>
    </main>
  );
}
