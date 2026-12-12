// components/sidebar/sidebar.tsx

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Show, useUser } from "@clerk/nextjs";
import { ArrowUpRight, CreditCard, Heart, LogOut, ShoppingCart, ShoppingBag, Truck, UserRound, X } from "lucide-react";
import { SignOutButton } from "@/components/auth/signout-button";
import { useSidebarToggle } from "@/components/sidebar/sidebar-toggle-context";
import { ROLE_LEVELS } from "@/lib/rbac/rbac";

const links = [
  { href: "/profile", label: "Mon Profile", icon: UserRound },
  { href: "/", label: "Favoris", icon: Heart },
  { href: "/", label: "Panier", icon: ShoppingCart },
  { href: "/", label: "Commande", icon: ShoppingBag },
  { href: "/", label: "Paiement", icon: CreditCard },
  { href: "/", label: "Livraison", icon: Truck },
];

export default function Sidebar() {
  const { isOpen, close } = useSidebarToggle();
  const { user } = useUser();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [close, isOpen]);

  // Hide sidebar completely for GUEST role
  const guestRole = user?.publicMetadata?.role === "GUEST";
  if (guestRole) return null;

  let portal: { href: string; label: string } | null = null;

  switch (user?.publicMetadata?.role) {
    case "SUPER_ADMIN":
    case "ADMIN":
      portal = { href: "/roles/admin", label: "Portail Admin" };
      break;
    case "MANAGER":
      portal = { href: "/roles/manager", label: "Portail Manager" };
      break;
    case "SUPERVISOR":
      portal = { href: "/roles/supervisor", label: "Portail Supervisor" };
      break;
    case "TEAM_LEADER":
      portal = { href: "/roles/team-leader", label: "Portail Team-leader" };
      break;
    case "AGENT":
      portal = { href: "/roles/agent", label: "Portail Agent" };
      break;
  }

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [close, isOpen]);

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={close}
          className="fixed inset-0 z-60 cursor-default bg-cyan-950/20"
        />
      )}
      <aside
        id="navigation-sidebar"
        aria-label="Navigation de la boutique"
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`fixed inset-y-0 right-0 z-70 w-[min(20rem,calc(100vw-2rem))] overflow-y-auto border-l border-cyan-200 bg-white p-4 shadow-xl transition-transform duration-200 ${isOpen ? "translate-x-0" : "pointer-events-none translate-x-full"}`}
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="flex flex-col text-xs font-semibold tracking-wider text-cyan-700">
            <span className="uppercase">{user?.fullName ?? "Utilisateur"}</span>
            <span className="font-normal normal-case tracking-normal text-slate-500">
              {user?.primaryEmailAddress?.emailAddress ?? ""}
            </span>
            {typeof user?.publicMetadata?.role === "string" && ROLE_LEVELS[user.publicMetadata.role as keyof typeof ROLE_LEVELS] >= 1 && ROLE_LEVELS[user.publicMetadata.role as keyof typeof ROLE_LEVELS] <= 6 && (
              <>
                <span className="font-normal normal-case tracking-normal text-slate-500">
                  {String(user.publicMetadata.role)}
                </span>
                <span className="font-normal normal-case tracking-normal text-slate-500">
                  Niveau: {String(ROLE_LEVELS[user.publicMetadata.role as keyof typeof ROLE_LEVELS])}
                </span>
              </>
            )}
          </p>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer le menu"
            tabIndex={isOpen ? 0 : -1}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-cyan-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <nav className="rounded-xl border border-cyan-200 bg-white p-3">
          <ul className="flex flex-col gap-1">
          {links.map(({ href, label, icon: Icon }) => (
            <li key={label}>
              <Link
                href={href}
                onClick={close}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-cyan-50 hover:text-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            </li>
          ))}
          <Show when="signed-in">
            <li>
              <SignOutButton className="w-full justify-start gap-3 rounded-lg bg-transparent px-3 py-2.5 text-sm font-medium text-slate-700 shadow-none hover:bg-cyan-50 hover:text-cyan-800">
                <LogOut aria-hidden="true" className="h-4 w-4 shrink-0" />
                Déconnexion
              </SignOutButton>
            </li>
          </Show>
        </ul>
        {portal && (
          <Link
            href={portal.href}
            onClick={close}
            className="mt-4 flex items-center justify-between rounded-lg bg-cyan-50 px-3 py-3 text-sm font-semibold text-cyan-800 hover:bg-cyan-100"
          >
            {portal.label}
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        )}
        </nav>
      </aside>
    </>
  );
}
