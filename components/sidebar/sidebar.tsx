"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CreditCard,
  Heart,
  LogOut,
  ShoppingBag,
  ShoppingCart,
  Truck,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { SignOutButton } from "@/components/auth/signout-button";
import { useSidebarToggle } from "@/components/sidebar/sidebar-toggle-context";

export type SidebarIconKey =
  | "user"
  | "heart"
  | "cart"
  | "bag"
  | "card"
  | "truck";

export interface SidebarLinkItem {
  readonly href: string;
  readonly label: string;
  readonly iconKey: SidebarIconKey;
}

export interface PortalLink {
  readonly href: string;
  readonly label: string;
}

export interface SidebarUserData {
  readonly fullName: string;
  readonly email: string;
  readonly role: string | null;
  readonly roleLevel: number | null;
  readonly isSignedIn: boolean;
}

export interface SidebarClientProps {
  readonly links: readonly SidebarLinkItem[];
  readonly portal: PortalLink | null;
  readonly user: SidebarUserData;
}

const ICON_MAP: Record<SidebarIconKey, LucideIcon> = {
  user: UserRound,
  heart: Heart,
  cart: ShoppingCart,
  bag: ShoppingBag,
  card: CreditCard,
  truck: Truck,
};

const NAV_ITEM_CLASS =
  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-cyan-50 hover:text-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700";

export default function SidebarClient({
  links,
  portal,
  user,
}: SidebarClientProps) {
  const { isOpen, close } = useSidebarToggle();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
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
        className={`fixed inset-y-0 right-0 z-70 w-[min(20rem,calc(100vw-2rem))] overflow-y-auto border-l border-cyan-200 bg-white p-4 shadow-xl transition-transform duration-200 ${
          isOpen ? "translate-x-0" : "pointer-events-none translate-x-full"
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex flex-col text-xs font-semibold tracking-wider text-cyan-700">
            <span className="uppercase">{user.fullName}</span>
            {user.email && (
              <span className="font-normal normal-case tracking-normal text-slate-500">
                {user.email}
              </span>
            )}
            {user.role && user.roleLevel !== null && (
              <>
                <span className="font-normal normal-case tracking-normal text-slate-500">
                  {user.role}
                </span>
                <span className="font-normal normal-case tracking-normal text-slate-500">
                  Niveau: {user.roleLevel}
                </span>
              </>
            )}
          </div>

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
            {links.map(({ href, label, iconKey }) => {
              const Icon = ICON_MAP[iconKey];

              return (
                <li key={`${label}-${href}`}>
                  <Link href={href} onClick={close} className={NAV_ITEM_CLASS}>
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </Link>
                </li>
              );
            })}

            {user.isSignedIn && (
              <li>
                <SignOutButton
                  className={`${NAV_ITEM_CLASS} w-full justify-start bg-transparent shadow-none`}
                >
                  <LogOut aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>Déconnexion</span>
                </SignOutButton>
              </li>
            )}
          </ul>

          {portal && (
            <Link
              href={portal.href}
              onClick={close}
              className="mt-4 flex items-center justify-between rounded-lg bg-cyan-50 px-3 py-3 text-sm font-semibold text-cyan-800 hover:bg-cyan-100"
            >
              <span>{portal.label}</span>
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          )}
        </nav>
      </aside>
    </>
  );
}
