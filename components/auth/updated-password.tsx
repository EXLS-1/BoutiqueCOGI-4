"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export default function UpdatedPassword() {
  return (
    <main className="flex min-h-[calc(100vh-7rem)] items-center justify-center px-4 py-12">
      <section
        aria-labelledby="updated-password-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
      >
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 id="updated-password-title" className="text-2xl font-bold tracking-tight text-slate-900">
          Mot de passe mis à jour
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Votre mot de passe a été modifié avec succès. Vous pouvez maintenant vous connecter avec vos nouvelles informations.
        </p>
        <Link
          href="/auth/sign-in"
          className="mt-7 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
        >
          Se connecter
        </Link>
      </section>
    </main>
  );
}
