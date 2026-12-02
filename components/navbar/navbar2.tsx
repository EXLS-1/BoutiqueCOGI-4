"use client";

import { Menu } from "lucide-react";
import { useSidebarToggle } from "@/components/sidebar/sidebar-toggle-context";

export default function Navbar2() {
  const { isOpen, toggle } = useSidebarToggle();

  return (
    <nav
      aria-label="Navigation secondaire"
      className="pointer-events-none absolute inset-x-0 top-full -translate-y-2 border-b border-cyan-200 bg-white/95 opacity-0 shadow-sm backdrop-blur transition duration-200 group-hover/navigation:pointer-events-auto group-hover/navigation:translate-y-0 group-hover/navigation:opacity-100 group-focus-within/navigation:pointer-events-auto group-focus-within/navigation:translate-y-0 group-focus-within/navigation:opacity-100"
    >
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-4">
        <span className="text-sm font-medium text-cyan-500">Bienvenue dans la Boutique de votre choix</span>
        <button
          type="button"
          onClick={toggle}
          aria-label={isOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={isOpen}
          aria-controls="navigation-sidebar"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-cyan-800 transition-colors hover:bg-cyan-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
    </nav>
  );
}
