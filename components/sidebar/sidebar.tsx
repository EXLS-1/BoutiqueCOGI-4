"use client";

import { useEffect, useId, useRef } from "react";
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

export type SidebarIconKey = "user" | "heart" | "cart" | "bag" | "card" | "truck";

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
  "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-cyan-50 hover:text-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700";

export default function SidebarClient({
  links,
  portal,
  user,
}: SidebarClientProps) {
  const { isOpen, close } = useSidebarToggle();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      closeButtonRef.current?.focus({ preventScroll: true });
    }
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    return () => {
      root.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const dismiss = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    else close();
  };

  return (
    <dialog
      ref={dialogRef}
      id="navigation-sidebar"
      aria-labelledby={titleId}
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
      className="fixed inset-y-0 right-0 m-0 h-dvh max-h-none w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain border-l border-cyan-200 bg-white p-4 text-slate-900 shadow-xl backdrop:bg-cyan-950/30"
    >
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold text-cyan-800">
            Menu de navigation
          </h2>
          <div className="mt-2 flex min-w-0 flex-col text-xs font-semibold tracking-wider text-cyan-700">
            <span className="truncate uppercase">{user.fullName}</span>
            {user.email && (
              <span className="truncate font-normal normal-case tracking-normal text-slate-500">
                {user.email}
              </span>
            )}
            {user.role && user.roleLevel !== null && (
              <span className="font-normal normal-case tracking-normal text-slate-500">
                {user.role} · Niveau {user.roleLevel}
              </span>
            )}
          </div>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          onClick={dismiss}
          aria-label="Fermer le menu"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-cyan-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </header>

      <nav
        aria-label="Navigation de la boutique"
        className="rounded-xl border border-cyan-200 bg-white p-3"
      >
        <ul className="flex flex-col gap-1">
          {links.map(({ href, label, iconKey }) => {
            const Icon = ICON_MAP[iconKey];

            return (
              <li key={`${label}-${href}`}>
                <Link href={href} onClick={dismiss} className={NAV_ITEM_CLASS}>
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
            onClick={dismiss}
            className="mt-4 flex min-h-11 items-center justify-between rounded-lg bg-cyan-50 px-3 py-3 text-sm font-semibold text-cyan-800 hover:bg-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
          >
            <span>{portal.label}</span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        )}
      </nav>
    </dialog>
  );
}
