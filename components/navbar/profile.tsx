// components/navbar/profile.tsx

"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Pencil, Check, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { SignOutButton } from "@/components/auth/signout-button";
import { useRBAC, type RBACUser, type RoleVisualConfig } from "@/hooks/rbac/userbac";

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "U";
  return (
    cleaned
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-4 w-full max-w-2xl mx-auto p-6" aria-busy="true">
      <Skeleton className="h-8 w-44" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-full" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
    </div>
  );
}

function UnauthenticatedState() {
  return (
    <div className="space-y-4 w-full max-w-2xl mx-auto p-6">
      <p className="text-base text-slate-700">
        Veuillez vous connecter pour consulter votre profil.
      </p>
      <Link
        href="/auth/sign-in"
        className="inline-flex items-center justify-center rounded-md bg-cyan-600 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-700 transition-colors"
      >
        Se connecter
      </Link>
    </div>
  );
}

function RoleBadge({ label, visual }: { label: string; visual: RoleVisualConfig }) {
  const Icon = visual.icon;
  return (
    <Badge
      variant="outline"
      className={`gap-1.5 text-xs font-semibold px-2.5 py-1 ${visual.badgeClassName}`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {label}
    </Badge>
  );
}

export default function Profile() {
  const { user, label, isLoading, isAuthenticated, visual, isAdmin, isStaff, setUserState } =
    useRBAC();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (isLoading) return <ProfileSkeleton />;
  if (!isAuthenticated) return <UnauthenticatedState />;

  const startEditing = () => {
    setDraftName(user.name);
    setErrorMsg(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setDraftName(user.name);
    setErrorMsg(null);
    setIsEditing(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = draftName.trim();
    if (!trimmedName) {
      setErrorMsg("Le nom est requis.");
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });

      if (!res.ok) {
        setErrorMsg("Échec de l'enregistrement en base.");
        return;
      }

      const data = (await res.json()) as { user?: RBACUser };
      if (data.user) setUserState(data.user);
      setIsEditing(false);
    } catch {
      setErrorMsg("Erreur réseau lors de la mise à jour.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <article className="w-full max-w-2xl mx-auto rounded-xl bg-white shadow-sm border border-slate-200 overflow-hidden">
      <header className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 border-2 border-cyan-200">
            <AvatarImage src={user.avatar || undefined} alt={user.name || "Avatar"} />
            <AvatarFallback className="bg-cyan-600 text-white text-lg font-bold">
              {getInitials(user.name)}
            </AvatarFallback>
          </Avatar>

          <div className="space-y-1">
            {isEditing ? (
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  disabled={isSaving}
                  aria-label="Nom complet"
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <button
                  type="submit"
                  disabled={isSaving}
                  aria-label="Enregistrer"
                  className="p-1.5 rounded-md bg-cyan-600 text-white hover:bg-cyan-700 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={isSaving}
                  aria-label="Annuler"
                  className="p-1.5 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  {user.name || "Utilisateur connecté"}
                </h1>
                <button
                  type="button"
                  onClick={startEditing}
                  aria-label="Modifier le profil"
                  className="p-1 rounded-md text-slate-500 hover:text-cyan-700 hover:bg-cyan-50 transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            )}

            {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}
            {user.email && <p className="text-sm text-slate-500">{user.email}</p>}

            <div className="pt-1 flex items-center gap-2">
              <RoleBadge label={label} visual={visual} />
              {(isAdmin || isStaff) && (
                <span className="text-xs font-medium text-slate-600">
                  {isAdmin ? "Accès Admin" : "Accès Staff"}
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      <footer className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
        <SignOutButton className="px-6 py-2 text-sm font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-rose-200 transition-colors cursor-pointer" />
      </footer>
    </article>
  );
}
