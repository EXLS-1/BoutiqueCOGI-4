// components/footer/footer.tsx
"use client";

import Link from "next/link";
import { FooterNewsletterForm } from "@/components/footer/footer-newsletter-form";
import { SignOutButton } from "@/components/auth/signout-button";
import { NAV_ITEM_CLASS } from "@/components/sidebar/sidebar";
import { useUser } from "@clerk/nextjs";

export function Footer() {
  const { user } = useUser();
  const isSignedIn = !!user;
  const year = new Date().getFullYear();
  return (
    <footer >
      <div className="mx-auto flex w-full bg-white text-cyan-500 pt-6 pb-6 border-t border-cyan-500">
        <div className="max-w-7xl px-4 py-8 sm:px-6 md:justify-between lg:px-8">

          <div>
            <Link
              href="/"
              className="bg-red-500 px-10 rounded-full py-4 text-white text-bold shadow-sm transition-all duration-300 hover:bg-cyan-200 hover:text-cyan-700 active:scale-95"
            >
              COGI
            </Link>
          </div>

        </div>

        <div className="max-w-7xl px-4 py-8 sm:px-6 md:justify-between lg:px-8">

          <div>
            <Link
              id="footer-newsletter-heading"
              href="/newsletter"
              className="text-cyan-500 hover:text-rose-500 text-lg transition-colors"
            >
              Newsletter
            </Link>
            <FooterNewsletterForm headingId="footer-newsletter-heading" />
          </div>

        </div>

        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:justify-between lg:px-8">
          <div>
            <a href="/contact" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">
              Contactez-nous
            </a>
          </div>
          <div>
          <a href="/faq" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">
          
            FAQ
          </a>
          </div>
          <div>
            <a href="/about" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">
              À propos de COGI
            </a>
          </div>
          {isSignedIn && (
            <div>
              <SignOutButton
                className="text-cyan-500 hover:text-rose-500 text-lg transition-colors"
              >
                <span>
                  Déconnexion
                </span>
              </SignOutButton>
            </div>
          )}
          {!isSignedIn && (
            <div aria-hidden="true" className="hidden">
              <SignOutButton
                className={`${NAV_ITEM_CLASS} w-full justify-start bg-transparent shadow-none`}
                disabled
              >
                <span>
                  Déconnexion
                </span>
              </SignOutButton>
            </div>
          )}
        </div>

        <div className="max-w-7xl px-4 py-8 sm:px-6 md:items-center md:justify-between lg:px-8">
          <div>
            <Link href="/conditions/terms of sale" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">
              Politique de Vente
            </Link>
          </div>
          <Link href="/conditions/terms of use" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">
            Condition Générale
          </Link>
          <div>
            <Link href="/conditions/privacy" className="text-cyan-500 hover:text-rose-500 text-lg transition-colors">
              Confidentialité
            </Link>
          </div>
        </div>
      </div>

      <div>
        <p className="text-sm text-cyan-800">
          &copy; {year}. www.cogi.com. Tous droits réservés.
        </p>
      </div>

    </footer >
  );
}
