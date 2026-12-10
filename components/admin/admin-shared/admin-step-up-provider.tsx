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

const AdminStepUpContext = createContext<AdminStepUpRequest | null>(null);

export function AdminStepUpProvider({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resolverRef = useRef<((pin: string | null) => void) | null>(null);
  const titleId = useId();
  const hintId = useId();
  const [reason, setReason] = useState<string | null>(null);
  const [pin, setPin] = useState("");

  const requestStepUpPin = useCallback<AdminStepUpRequest>((actionReason) => {
    if (resolverRef.current) return Promise.resolve(null);

    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setPin("");
      setReason(actionReason);
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (reason && !dialog.open) {
      dialog.showModal();
    } else if (!reason && dialog.open) {
      dialog.close("cancel");
    }
  }, [reason]);

  const handleClose = () => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setPin("");
    setReason(null);
    if (dialogRef.current) {
      dialogRef.current.returnValue = "";
    }
    resolve?.(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const resolve = resolverRef.current;
    if (!resolve || pin.length < 8 || pin.length > 64) return;

    resolverRef.current = null;
    setPin("");
    setReason(null);
    dialogRef.current?.close("verified");
    resolve(pin);
  };

  return (
    <AdminStepUpContext.Provider value={requestStepUpPin}>
      {children}
      <dialog
        ref={dialogRef}
        className="admin-step-up-dialog w-[min(100%-2rem,28rem)] rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl"
        aria-labelledby={titleId}
        aria-describedby={hintId}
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
              onChange={(event) => setPin(event.target.value.slice(0, 64))}
              autoComplete="current-password"
              autoFocus
              required
              minLength={8}
              maxLength={64}
              aria-describedby={hintId}
              className="min-h-12 w-full rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p id={hintId} className="text-xs text-muted-foreground">
              Saisissez votre PIN de 8 à 64 caractères. Il est vérifié sur le
              serveur et n&apos;ouvre pas d&apos;autorisation réutilisable.
            </p>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.close("cancel")}
              className="min-h-11 rounded-md border border-border px-4 text-sm font-medium hover:bg-muted"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={pin.length < 8 || pin.length > 64}
              className="min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              Confirmer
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
