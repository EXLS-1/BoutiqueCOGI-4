"use client";

import { useState, type FormEvent } from "react";
import { useSignIn } from "@clerk/nextjs";
import Link from "next/link";
import { ArrowLeft, KeyRound, Loader2, Mail, ShieldCheck } from "lucide-react";
import UpdatedPassword from "@/components/auth/updated-password";

type Step = "email" | "code" | "password" | "complete";

function getClerkError(error: unknown): string {
  if (typeof error === "object" && error !== null && "errors" in error) {
    const errors = (error as { errors?: Array<{ longMessage?: string; message?: string }> }).errors;
    const message = errors?.[0]?.longMessage ?? errors?.[0]?.message;
    if (message) return message;
  }
  return "Une erreur est survenue. Vérifiez les informations saisies puis réessayez.";
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function ForgotPassword() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (step === "complete") return <UpdatedPassword />;

  const submitEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setError("Saisissez une adresse e-mail valide.");
      return;
    }
    if (!isLoaded || !signIn) return;

    setIsSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await signIn.create({ identifier: normalizedEmail, strategy: "reset_password_email_code" });
      setEmail(normalizedEmail);
      setStep("code");
      setNotice("Si cette adresse est associée à un compte, un code de vérification vient d’être envoyé.");
    } catch (caught) {
      setError(getClerkError(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedCode = code.replace(/\s/g, "");
    if (!/^\d{4,8}$/.test(normalizedCode)) {
      setError("Saisissez le code reçu par e-mail.");
      return;
    }
    if (!isLoaded || !signIn) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const result = await signIn.attemptFirstFactor({
        strategy: "reset_password_email_code",
        code: normalizedCode,
      });
      if (result.status === "needs_new_password") {
        setStep("password");
        setNotice(null);
      } else if (result.status === "complete") {
        if (result.createdSessionId) await setActive({ session: result.createdSessionId });
        setStep("complete");
      } else {
        setError("Le code a été accepté, mais la réinitialisation doit encore être terminée.");
      }
    } catch (caught) {
      setError(getClerkError(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmation) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    if (!isLoaded || !signIn) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const result = await signIn.resetPassword({ password });
      if (result.status === "complete") {
        if (result.createdSessionId) await setActive({ session: result.createdSessionId });
        setStep("complete");
      } else {
        setError("Le mot de passe n’a pas pu être confirmé. Recommencez le processus.");
      }
    } catch (caught) {
      setError(getClerkError(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  const resendCode = async () => {
    if (!isLoaded || !signIn || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await signIn.create({ identifier: email, strategy: "reset_password_email_code" });
      setNotice("Un nouveau code vient d’être envoyé.");
    } catch (caught) {
      setError(getClerkError(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  const title = step === "email" ? "Mot de passe oublié ?" : step === "code" ? "Vérifiez votre e-mail" : "Choisissez un nouveau mot de passe";
  const description = step === "email" ? "Saisissez votre adresse e-mail pour recevoir un code de réinitialisation." : step === "code" ? `Nous avons envoyé un code à ${email}.` : "Utilisez un mot de passe unique d’au moins 8 caractères.";

  return (
    <main className="flex min-h-[calc(100vh-7rem)] items-center justify-center px-4 py-12">
      <section aria-labelledby="forgot-password-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
          {step === "email" ? <Mail className="h-6 w-6" aria-hidden="true" /> : step === "code" ? <ShieldCheck className="h-6 w-6" aria-hidden="true" /> : <KeyRound className="h-6 w-6" aria-hidden="true" />}
        </div>
        <h1 id="forgot-password-title" className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
        {notice && <p className="mt-4 rounded-lg bg-cyan-50 px-3 py-2 text-sm text-cyan-800" role="status">{notice}</p>}
        {error && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}

        {step === "email" && <form onSubmit={submitEmail} className="mt-6 space-y-4">
          <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700">Adresse e-mail</label>
          <input id="forgot-email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={isSubmitting} className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100" />
          <button type="submit" disabled={!isLoaded || isSubmitting} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Envoyer le code
          </button>
        </form>}

        {step === "code" && <form onSubmit={submitCode} className="mt-6 space-y-4">
          <label htmlFor="reset-code" className="block text-sm font-medium text-slate-700">Code de vérification</label>
          <input id="reset-code" type="text" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9 ]{4,8}" required value={code} onChange={(event) => setCode(event.target.value)} disabled={isSubmitting} className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-center text-lg tracking-[0.3em] text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100" />
          <button type="submit" disabled={!isLoaded || isSubmitting} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Vérifier le code
          </button>
          <button type="button" onClick={resendCode} disabled={isSubmitting} className="w-full text-sm font-medium text-cyan-700 hover:text-cyan-800 disabled:opacity-60">Renvoyer un code</button>
        </form>}

        {step === "password" && <form onSubmit={submitPassword} className="mt-6 space-y-4">
          <label htmlFor="new-password" className="block text-sm font-medium text-slate-700">Nouveau mot de passe</label>
          <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} disabled={isSubmitting} className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100" />
          <label htmlFor="confirm-password" className="block text-sm font-medium text-slate-700">Confirmer le mot de passe</label>
          <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={isSubmitting} className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100" />
          <button type="submit" disabled={!isLoaded || isSubmitting} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Mettre à jour le mot de passe
          </button>
        </form>}

        <Link href="/auth/sign-in" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-cyan-700"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Retour à la connexion</Link>
      </section>
    </main>
  );
}
