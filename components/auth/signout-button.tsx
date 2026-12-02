// components/auth/signout-button.tsx

"use client";

import * as React from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";

export interface SignOutButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
  children?: React.ReactNode;
  disabled?: boolean;
}

/** Bouton atomique de déconnexion.
 * Déclenche la déconnexion via Clerk et redirige vers la page de connexion.
 * Utilisable dans une navbar, un footer ou une page d'accueil.
 */
export function SignOutButton({
  className,
  children,
  disabled,
  ...props
}: SignOutButtonProps) {
  const { isLoaded, isSignedIn } = useUser();
  const { signOut } = useClerk();

  if (!isLoaded) {
    return null;
  }

  const handleClick = async () => {
    if (!disabled && isSignedIn) {
      await signOut({ redirectUrl: "/" });
    }
  };

  return (
    <Button
      type="button"
      onClick={handleClick}
      className={cn("w-auto", className)}
      disabled={disabled || !isSignedIn}
      {...props}
    >
      {children ?? "Se déconnecter"}
    </Button>
  );
}
