

import Link from "next/link";
import {connection} from "next/server";

const footerLinks = [
  { href: "/", label: "Accueil" },
  { href: "/#articles", label: "Articles" },
  { href: "/#newsletter", label: "Newsletter" },
  { href: "/profile", label: "Mon compte" },
];

export async function Footer() {
  await connection();   // 👈 marks this component as request‑bound
  const year = new Date().getFullYear();
  return (
    <footer className="bg-white text-cyan-500 pt-6 pb-6 border-t border-cyan-500">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <Link
          href="/"
          className="w-fit font-playfair text-2xl font-bold text-red-500 transition-colors hover:text-cyan-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-700"
        >
          COGI
        </Link>

        <nav aria-label="Navigation de pied de page">
          <ul className="flex flex-wrap gap-x-6 gap-y-3">
            {footerLinks.map(({ href, label }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="text-sm font-medium text-cyan-800 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-700"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="text-sm text-cyan-800">
          &copy; {year}. Tous droits réservés.
        </p>
      </div>
      <div className="flex gap-6">
        <a href="/terms of sale" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">Politique de Vente</a>
        <a href="/terms of use" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">Condition Générale</a>
        <a href="/privacy" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">Confidentialité</a>
      </div>
    </footer>
  );
}
