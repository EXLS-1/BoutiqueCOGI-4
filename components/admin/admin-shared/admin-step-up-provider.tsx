// components/admin/admin-shared/admin-step-up-provider.tsx

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

type AdminStepUpRequest = (reason: string) => Promise<string | null>;

type VerifyResult = { ok: true } | { ok: false; message: string };

const AdminStepUpContext = createContext<AdminStepUpRequest | null>(null);

const PIN_MIN_LENGTH = 8;
const PIN_MAX_LENGTH = 64;

/**
 * Verify the PIN with the server. Pure: does not touch React state,
 * returns a discriminated result so the caller decides what to do.
 */
async function verifyPinWithServer(
  submittedPin: string,
  signal: AbortSignal,
): Promise<VerifyResult> {
  try {
    const response = await fetch("/api/admin/step-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: submittedPin }),
      credentials: "same-origin",
      signal,
    });

    if (response.status === 429) {
      return {
        ok: false,
        message: "Trop de tentatives. Réessayez dans un instant.",
      };
    }

    if (response.status === 401 || response.status === 403) {
      return { ok: false, message: "PIN invalide - réessayez." };
    }

    if (!response.ok) {
      return {
        ok: false,
        message: "Vérification impossible pour le moment. Réessayez.",
      };
    }

    const data: unknown = await response.json();

    if (
      typeof data === "object" &&
      data !== null &&
      "success" in data &&
      (data as { success: unknown }).success === true
    ) {
      return { ok: true };
    }

    return { ok: false, message: "PIN invalide - réessayez." };
  } catch (error) {
    // Silent abort: the caller (handleClose/cleanup) already resolved the
    // promise with `null`, we just bail out without surfacing an error.
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, message: "" };
    }
    console.error("Error verifying PIN with server:", error);
    return {
      ok: false,
      message: "Erreur réseau. Vérifiez votre connexion et réessayez.",
    };
  }
}

export function AdminStepUpProvider({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resolverRef = useRef<((pin: string | null) => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const titleId = useId();
  const hintId = useId();
  const errorId = useId();

  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const requestStepUpPin = useCallback<AdminStepUpRequest>((actionReason) => {
    // Reject concurrent requests: only one step-up at a time.
    if (resolverRef.current) return Promise.resolve(null);

    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setPin("");
      setError(null);
      setReason(actionReason);
    });
  }, []);

  // Open / close the <dialog> based on the presence of a pending request.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (reason && !dialog.open) {
      dialog.showModal();
    } else if (!reason && dialog.open) {
      dialog.close("cancel");
    }
  }, [reason]);

  const cleanup = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSubmitting(false);
    setPin("");
    setError(null);
    setReason(null);
  };

  const handleClose = () => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    cleanup();
    if (dialogRef.current) {
      dialogRef.current.returnValue = "";
    }
    // If we closed before resolving (cancel / Escape), resolve with null.
    resolve?.(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const resolve = resolverRef.current;
    if (!resolve || isSubmitting) return;
    if (pin.length < PIN_MIN_LENGTH || pin.length > PIN_MAX_LENGTH) return;

    setIsSubmitting(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await verifyPinWithServer(pin, controller.signal);

      // If the dialog was cancelled during the await, `handleClose` already
      // cleared the resolver and resolved the promise with `null`: bail out.
      if (resolverRef.current !== resolve) return;

      if (!result.ok) {
        // Ignore silent aborts (empty message).
        if (result.message) {
          setPin("");
          setError(result.message);
        }
        return;
      }

      // Success: clear resolver *before* closing to prevent `onClose`
      // from re-resolving, then reset state and resolve the original promise.
      resolverRef.current = null;
      cleanup();
      dialogRef.current?.close("verified");
      resolve(pin);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsSubmitting(false);
    }
  };

  const pinValid =
    pin.length >= PIN_MIN_LENGTH && pin.length <= PIN_MAX_LENGTH;
  const canSubmit = pinValid && !isSubmitting;
  const describedBy = error ? `${hintId} ${errorId}` : hintId;

  return (
    <AdminStepUpContext.Provider value={requestStepUpPin}>
      {children}
      <dialog
        ref={dialogRef}
        className="admin-step-up-dialog w-[min(100%-2rem,28rem)] rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        onClose={handleClose}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <h1 id={titleId} className="text-xl font-semibold">
              Confirmation de sécurité
            </h1>
            <p className="text-sm text-muted-foreground">
              {reason ?? "Confirmez cette opération sensible."}
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="admin-step-up-pin" className="text-sm font-medium">
              Votre PIN individuel
            </label>
            <input
              id="admin-step-up-pin"
              name="stepUpPin"
              type="password"
              value={pin}
              onChange={(event) => {
                setPin(event.target.value.slice(0, PIN_MAX_LENGTH));
                if (error) setError(null);
              }}
              autoComplete="current-password"
              autoFocus
              required
              minLength={PIN_MIN_LENGTH}
              maxLength={PIN_MAX_LENGTH}
              disabled={isSubmitting}
              aria-describedby={describedBy}
              aria-invalid={error ? true : undefined}
              className="min-h-12 w-full rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            <p id={hintId} className="text-xs text-muted-foreground">
              Saisissez votre PIN de {PIN_MIN_LENGTH} à {PIN_MAX_LENGTH}{" "}
              caractères. Il est vérifié sur le serveur et n&apos;ouvre pas
              d&apos;autorisation réutilisable.
            </p>
            {error && (
              <p
                id={errorId}
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.close("cancel")}
              disabled={isSubmitting}
              className="min-h-11 rounded-md border border-border px-4 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              aria-busy={isSubmitting}
              className="min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Vérification…" : "Confirmer"}
            </button>
          </div>
        </form>
      </dialog>
    </AdminStepUpContext.Provider>
  );
}

export function useAdminStepUp(): AdminStepUpRequest {
  const requestStepUpPin = useContext(AdminStepUpContext);
  if (!requestStepUpPin) {
    throw new Error("AdminStepUpProvider is missing from the application tree.");
  }
  return requestStepUpPin;
}
