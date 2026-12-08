// components/navbar/navbar.tsx

"use client";

import Link from "next/link";
import {
  Show,
  UserButton,
  SignInButton,
  SignUpButton,
  useAuth,
  useUser,
} from "@clerk/nextjs";
import { LogIn, UserPlus, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Barre de navigation atomique et réutilisable avec Clerk.
 * Affiche les boutons Connexion / Inscription si l'utilisateur est anonyme,
 * et le lien Mon compte + bouton utilisateur s'il est authentifié.
 */
export default function Navbar() {
  const { isLoaded } = useAuth();
  const { user } = useUser();

  if (!isLoaded) {
    return null;
  }

  const userName =
    user?.fullName ||
    user?.username ||
    user?.primaryEmailAddress?.emailAddress ||
    "Mon compte";

  return (
    <nav className="h-14 border-b border-cyan-200 bg-cyan-100 backdrop-blur-lg">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-playfair font-bold text-3xl text-red-500 hover:text-cyan-400 transition-colors">
            COGI
          </span>
        </Link>
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between gap-3 h-14 text-underlined">
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400">
            <Link
              href="/"
              className="hover:text-red-500 hover:text-underlined transition-colors"
            >
              Recherche
            </Link>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400">
            <Link
              href="/"
              className="hover:text-red-500 hover:text-underlined transition-colors"
            >
              Devise
            </Link>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400">
            <Link
              href="/"
              className="hover:text-red-500 hover:text-underlined transition-colors"
            >
              Favori
            </Link>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400">
            <Link
              href="/"
              className="hover:text-red-500 hover:text-underlined transition-colors"
            >
              Panier
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-3 text-cyan-400">
          <Show when="signed-in">
            <Link
              href="/profile"
              className="text-sm font-medium text-cyan-400 hover:text-red-500 hover:text-underlined transition-colors"
            >
              {userName}
            </Link>
            <UserButton
              showName={false}
              appearance={{
                elements: {
                  dropdownMenu: "border border-background/50 bg-background",
                  dropdownMenuItem:
                    "text-sm text-foreground hover:bg-accent hover:text-accent-foreground",
                  userButton:
                    "flex h-8 w-8 items-center justify-center rounded-full",
                  userButtonAvatar: "h-8 w-8 rounded-full",
                },
              }}
            >
              <UserButton.MenuItems>
                <UserButton.Link
                  label="Mon compte"
                  labelIcon={<UserRound aria-hidden="true" className="h-4 w-4" />}
                  href="/profile"
                />
              </UserButton.MenuItems>
            </UserButton>
          </Show>
          <Show when="signed-out">
            <SignUpButton mode="redirect">
              <Button className="border border-cyan-400 bg-white text-cyan-400 shadow-sm transition-all duration-300 hover:border-rose-500 hover:bg-rose-500 hover:text-white active:scale-95">
                <UserPlus aria-hidden="true" className="h-4 w-4" />
                <span className="font-semibold">S&apos;inscrire</span>
              </Button>
            </SignUpButton>
            <SignInButton mode="redirect">
              <Button
                variant="ghost"
                className="bg-cyan-400 text-white shadow-sm transition-all duration-300 hover:bg-rose-500 active:scale-95"
              >
                <LogIn aria-hidden="true" className="h-4 w-4" />
                <span className="font-medium">Se connecter</span>
              </Button>
            </SignInButton>
          </Show>
        </div>
      </div>
    </nav>
  );
}

export function NavbarSkeleton() {
  return (
    <nav
      className="h-14 border-b border-cyan-200 bg-cyan-100 backdrop-blur-lg"
    >
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="font-playfair font-bold text-3xl text-red-500 hover:text-cyan-400 transition-colors">
            COGI
          </span>
        </div>
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400">
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400" />
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400" />
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400" />
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-400" />
        </div>
        <div className="flex items-center gap-3 text-cyan-400">
          <div className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
          <div className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
          <div className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
          <div className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
        </div>
        <div className="flex items-center gap-3 text-cyan-400">
          <div className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
          <div className="h-6 w-24 rounded bg-gray-200 animate-pulse" />
        </div>
      </div>
    </nav>
  );
}