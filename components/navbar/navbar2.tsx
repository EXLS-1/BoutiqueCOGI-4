"use client";

import Link from "next/link";

export default function Navbar2() {
  return (
    <nav
      aria-label="Navigation secondaire"
      className="pointer-events-none absolute inset-x-0 top-full -translate-y-2 border-b border-cyan-200 bg-cyan-200 opacity-0 shadow-sm backdrop-blur transition duration-200 group-hover/navigation:pointer-events-auto group-hover/navigation:translate-y-0 group-hover/navigation:opacity-100 group-focus-within/navigation:pointer-events-auto group-focus-within/navigation:translate-y-0 group-focus-within/navigation:opacity-100"
    >
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-4">
        <div className="hidden md:flex items-center gap-6 text-sm font-medium text-cyan-700">
                    <Link
                      href="/products"
                      className="hover:text-red-500 hover:text-underlined transition-colors"
                    >
                      NOUVEAUTES
                    </Link>
                  </div>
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
      </div>
    </nav>
  );
}
