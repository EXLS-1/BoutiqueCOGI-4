"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface FooterNewsletterFormProps {
  headingId?: string;
}

/**
 * Formulaire d'inscription à la newsletter affiché dans le pied de page.
 */
export function FooterNewsletterForm({ headingId }: FooterNewsletterFormProps) {
  const emailId = React.useId();
  const errorId = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [email, setEmail] = React.useState("");
  const [hasInteracted, setHasInteracted] = React.useState(false);
  const [showError, setShowError] = React.useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState("");
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(null);

  const errorMessage = "Veuillez saisir une adresse e-mail valide (ex. vous@exemple.com).";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    setHasInteracted(true);
    setSubmittedEmail(null);

    if (e.target.validity.valid) {
      setShowError(false);
      setLiveAnnouncement("");
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (hasInteracted) {
      const isValid = e.target.validity.valid;
      setShowError(!isValid);
      setLiveAnnouncement(isValid ? "" : errorMessage);
    }
  };

  const handleInvalid = (e: React.FormEvent<HTMLInputElement>) => {
    e.preventDefault();
    setHasInteracted(true);
    setShowError(true);
    setLiveAnnouncement("");
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = inputRef.current;
    if (!input) return;

    if (!input.checkValidity()) {
      setHasInteracted(true);
      setShowError(true);
      setLiveAnnouncement("");
      input.focus();
      return;
    }

    const trimmed = email.trim();
    setShowError(false);
    setLiveAnnouncement(`Inscription prête pour ${trimmed}.`);
    setSubmittedEmail(trimmed);
    setEmail("");
    setHasInteracted(false);
  };

  return (
    <form
      action="/newsletter"
      method="POST"
      aria-labelledby={headingId}
      onSubmit={handleSubmit}
      className="flex flex-col gap-1.5"
    >
      <label
        htmlFor={emailId}
        className="text-sm font-medium text-cyan-800"
      >
        Inscrivez-vous pour recevoir regulierement les offres de la boutique
        <span aria-hidden="true">*</span>
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          ref={inputRef}
          id={emailId}
          name="email"
          type="email"
          required
          value={email}
          onChange={handleChange}
          onBlur={handleBlur}
          onInvalid={handleInvalid}
          autoComplete="email"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          placeholder="votre_adresse_email@exemple.com"
          aria-invalid={showError}
          aria-describedby={showError ? errorId : undefined}
          className="min-h-12 border-cyan-700/70 bg-white text-base text-slate-900 placeholder:text-slate-500 user-invalid:border-destructive user-valid:border-emerald-600 sm:w-64 md:text-base"
        />
        <Button
          type="submit"
          className="min-h-12 bg-cyan-500 px-5 text-white hover:bg-rose-500"
        >
          S&apos;inscrire
        </Button>
      </div>
      {showError && (
        <p
          id={errorId}
          className="flex items-center gap-1.5 text-sm text-destructive"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      )}
      {submittedEmail && (
        <p className="flex items-center gap-1.5 text-sm text-emerald-700">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>Inscription prête pour {submittedEmail}.</span>
        </p>
      )}
      <div aria-live="polite" role="status" className="sr-only">
        {liveAnnouncement}
      </div>
    </form>
  );
}
