// components/auth/forgot-password.tsx

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, KeyRound, Loader2, Mail, ShieldCheck } from "lucide-react";
import UpdatedPassword from "@/components/auth/updated-password";

type Step = "email" | "code" | "password" | "complete";

const RESEND_COOLDOWN_SECONDS = 60;
const MIN_PASSWORD_LENGTH = 8;

interface ClerkErrorItem {
  code?: string;
  message?: string;
  longMessage?: string;
}

function extractClerkErrorMessage(err: unknown): string {
  if (!err || typeof err !== "object") {
    return "Une erreur inattendue est survenue. Veuillez réessayer.";
  }

  // Structure standard SDK Clerk v7 (objet erreur retourné par { error } ou exception)
  const candidate = err as {
    errors?: ClerkErrorItem[];
    message?: string;
    longMessage?: string;
  };

  if (Array.isArray(candidate.errors) && candidate.errors.length > 0) {
    return (
      candidate.errors[0]?.longMessage ||
      candidate.errors[0]?.message ||
      "Action impossible. Vérifiez vos informations."
    );
  }

  if (candidate.longMessage) return candidate.longMessage;
  if (candidate.message) return candidate.message;

  return "Une erreur est survenue lors de la communication avec le service d'authentification.";
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function ForgotPassword() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Verrou synchrone anti-double soumission (évite les race conditions avant le re-render)
  const submitLockRef = useRef(false);

  const isClerkFetching = fetchStatus === "fetching";
  const isBusy = isPending || isClerkFetching;

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  if (step === "complete") {
    return <UpdatedPassword />;
  }

  const handleSendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLockRef.current || isBusy) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setError("Veuillez saisir une adresse e-mail valide.");
      return;
    }

    if (!signIn) {
      setError("Le module d'authentification n'est pas encore prêt. Patientez un instant.");
      return;
    }

    submitLockRef.current = true;
    setIsPending(true);
    setError(null);
    setNotice(null);

    try {
      const { error: createError } = await signIn.create({
        identifier: normalizedEmail,
      });

      if (createError) {
        setError(extractClerkErrorMessage(createError));
        return;
      }

      const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();

      if (sendError) {
        setError(extractClerkErrorMessage(sendError));
        return;
      }

      setEmail(normalizedEmail);
      setCode("");
      setPassword("");
      setConfirmation("");
      setStep("code");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setNotice(
        "Si cette adresse est associée à un compte, un code de vérification vient d’être envoyé."
      );
    } catch (caught) {
      setError(extractClerkErrorMessage(caught));
    } finally {
      setIsPending(false);
      submitLockRef.current = false;
    }
  };

  const handleResendCode = async () => {
    if (submitLockRef.current || isBusy || resendCooldown > 0) return;

    if (!signIn) {
      setError("Le module d'authentification n'est pas disponible.");
      return;
    }

    submitLockRef.current = true;
    setIsPending(true);
    setError(null);

    try {
      const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();

      if (sendError) {
        setError(extractClerkErrorMessage(sendError));
        return;
      }

      setCode("");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setNotice("Un nouveau code de vérification vient d’être envoyé.");
    } catch (caught) {
      setError(extractClerkErrorMessage(caught));
    } finally {
      setIsPending(false);
      submitLockRef.current = false;
    }
  };

  const handleVerifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLockRef.current || isBusy) return;

    const normalizedCode = code.replace(/\s+/g, "").trim();
    if (normalizedCode.length < 4) {
      setError("Saisissez le code de vérification reçu par e-mail.");
      return;
    }

    if (!signIn) {
      setError("Session de réinitialisation introuvable. Recommencez depuis l'étape e-mail.");
      return;
    }

    submitLockRef.current = true;
    setIsPending(true);
    setError(null);

    try {
      const { error: verifyError } = await signIn.resetPasswordEmailCode.verifyCode({
        code: normalizedCode,
      });

      if (verifyError) {
        setError(extractClerkErrorMessage(verifyError));
        return;
      }

      setNotice(null);
      setStep("password");
    } catch (caught) {
      setError(extractClerkErrorMessage(caught));
    } finally {
      setIsPending(false);
      submitLockRef.current = false;
    }
  };

  const handleSubmitNewPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLockRef.current || isBusy) return;

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`);
      return;
    }

    if (password !== confirmation) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    if (!signIn) {
      setError("Session expirée. Veuillez recommencer la réinitialisation.");
      return;
    }

    submitLockRef.current = true;
    setIsPending(true);
    setError(null);

    try {
      const { error: submitError } = await signIn.resetPasswordEmailCode.submitPassword({
        password,
        signOutOfOtherSessions: true,
      });

      if (submitError) {
        setError(extractClerkErrorMessage(submitError));
        return;
      }

      if (signIn.status === "complete") {
        const { error: finalizeError } = await signIn.finalize({
          navigate: async ({ session, decorateUrl }) => {
            if (session?.currentTask) {
              // Tâche de session Clerk en attente (ex. configuration requise post-connexion)
              const taskUrl = decorateUrl("/auth/sign-in");
              if (taskUrl.startsWith("http")) {
                window.location.href = taskUrl;
              } else {
                router.push(taskUrl);
              }
              return;
            }
            // On bascule sur l'écran de confirmation <UpdatedPassword />
            setStep("complete");
          },
        });

        if (finalizeError) {
          setError(extractClerkErrorMessage(finalizeError));
          return;
        }

        // Nettoyage mémoire des secrets locaux
        setPassword("");
        setConfirmation("");
        setCode("");
        setStep("complete");
        return;
      }

      if (signIn.status === "needs_second_factor") {
        // Filet de sécurité si la 2FA est activée ultérieurement dans le dashboard Clerk
        setError(
          "La double authentification (2FA) est requise sur ce compte. Veuillez finaliser la vérification depuis la page de connexion."
        );
        return;
      }

      setError(
        "La réinitialisation n’a pas pu être finalisée automatiquement. Veuillez vous connecter avec votre nouveau mot de passe."
      );
    } catch (caught) {
      setError(extractClerkErrorMessage(caught));
    } finally {
      setIsPending(false);
      submitLockRef.current = false;
    }
  };

  const handleResetFlow = () => {
    if (isBusy) return;
    setStep("email");
    setCode("");
    setPassword("");
    setConfirmation("");
    setError(null);
    setNotice(null);
    setResendCooldown(0);
  };

  const title =
    step === "email"
      ? "Mot de passe oublié ?"
      : step === "code"
      ? "Vérifiez votre e-mail"
      : "Choisissez un nouveau mot de passe";

  const description =
    step === "email"
      ? "Saisissez votre adresse e-mail pour recevoir un code de réinitialisation."
      : step === "code"
      ? `Nous avons envoyé un code à ${email}.`
      : `Utilisez un mot de passe unique d’au moins ${MIN_PASSWORD_LENGTH} caractères.`;

  return (
    <main className="flex min-h-[calc(100vh-7rem)] items-center justify-center px-4 py-12">
      <section
        aria-labelledby="forgot-password-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
      >
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
          {step === "email" ? (
            <Mail className="h-6 w-6" aria-hidden="true" />
          ) : step === "code" ? (
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          ) : (
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          )}
        </div>

        <h1
          id="forgot-password-title"
          className="text-2xl font-bold tracking-tight text-slate-900"
        >
          {title}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>

        {notice && (
          <p
            className="mt-4 rounded-lg bg-cyan-50 px-3 py-2 text-sm text-cyan-800"
            role="status"
            aria-live="polite"
          >
            {notice}
          </p>
        )}

        {error && (
          <p
            className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
            role="alert"
            aria-live="assertive"
          >
            {error}
          </p>
        )}

        {step === "email" && (
          <form onSubmit={handleSendCode} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-sm font-medium text-slate-700"
              >
                Adresse e-mail
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={isBusy}
                placeholder="nom@exemple.com"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={!signIn || isBusy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Envoyer le code
            </button>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={handleVerifyCode} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="reset-code"
                className="block text-sm font-medium text-slate-700"
              >
                Code de vérification
              </label>
              <input
                id="reset-code"
                type="text"
                autoComplete="one-time-code"
                inputMode="numeric"
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
                disabled={isBusy}
                placeholder="123456"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-center text-lg tracking-[0.3em] text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={!signIn || isBusy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Vérifier le code
            </button>

            <div className="flex items-center justify-between pt-1 text-sm">
              <button
                type="button"
                onClick={handleResetFlow}
                disabled={isBusy}
                className="font-medium text-slate-600 hover:text-slate-900 disabled:opacity-60"
              >
                Modifier l’e-mail
              </button>

              <button
                type="button"
                onClick={handleResendCode}
                disabled={isBusy || resendCooldown > 0}
                className="font-medium text-cyan-700 hover:text-cyan-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resendCooldown > 0
                  ? `Renvoyer (${resendCooldown}s)`
                  : "Renvoyer un code"}
              </button>
            </div>
          </form>
        )}

        {step === "password" && (
          <form onSubmit={handleSubmitNewPassword} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-slate-700"
              >
                Nouveau mot de passe
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isBusy}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-sm font-medium text-slate-700"
              >
                Confirmer le mot de passe
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD_LENGTH}
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                disabled={isBusy}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:bg-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={!signIn || isBusy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Mettre à jour le mot de passe
            </button>
          </form>
        )}

        <Link
          href="/auth/sign-in"
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-cyan-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Retour à la connexion
        </Link>
      </section>
    </main>
  );
}
