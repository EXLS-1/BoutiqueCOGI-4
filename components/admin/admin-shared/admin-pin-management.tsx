"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAdminStepUp } from "@/components/admin/admin-shared/admin-step-up-provider";
import {
  createOrUpdatePinAction,
  getPinInfoAction,
  type PinInfo,
} from "@/lib/pin/admin-pin-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";

export function PinManagement() {
  const requestStepUpPin = useAdminStepUp();
  const [pinInfo, setPinInfo] = useState<PinInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const pinMismatch = error === "Les codes PIN ne correspondent pas.";

  const loadPinInfo = async () => {
    setIsLoading(true);
    try {
      setPinInfo(await getPinInfoAction());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void getPinInfoAction().then((info) => {
      if (!cancelled) {
        setPinInfo(info);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreateOrUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pin !== confirmPin) {
      setError("Les codes PIN ne correspondent pas.");
      return;
    }

    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const currentPin = pinInfo?.configured
        ? await requestStepUpPin("Modifier votre PIN individuel")
        : null;
      if (pinInfo?.configured && !currentPin) return;

      const result = await createOrUpdatePinAction(pin, currentPin ?? undefined);
      if (!result.success) {
        setError(result.error || "Erreur lors de l'enregistrement du PIN.");
        return;
      }

      setSuccess("PIN individuel enregistré avec succès.");
      setShowForm(false);
      setPin("");
      setConfirmPin("");
      await loadPinInfo();
    } catch (actionError) {
      console.error("[USER_STEP_UP_PIN_UI_ERROR]", actionError);
      setError("Erreur lors de l'enregistrement du PIN.");
    } finally {
      setActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-500" />
      </div>
    );
  }

  if (!pinInfo) {
    return (
      <Card className="border-rose-200 bg-rose-50">
        <CardContent className="py-6">
          <p className="text-rose-700" role="alert">
            Impossible de charger votre configuration de sécurité. Actualisez
            la page et réessayez.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="border-cyan-200 bg-white">
        <CardHeader>
          <CardTitle className="text-slate-800">Votre PIN individuel</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-slate-800">État</p>
              <p className="text-sm text-slate-600">
                {pinInfo.configured
                  ? "Configuré pour confirmer les opérations sensibles"
                  : "À configurer avant toute opération sensible"}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                pinInfo.configured
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {pinInfo.configured ? "Configuré" : "Non configuré"}
            </span>
          </div>

          {!pinInfo.configured && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Les opérations sensibles restent bloquées tant que vous n’avez
              pas défini votre PIN.
            </p>
          )}

          {success && (
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
              {success}
            </p>
          )}
          {error && !showForm && (
            <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-cyan-200 bg-white">
        <CardHeader>
          <CardTitle className="text-slate-800">Gestion du PIN</CardTitle>
        </CardHeader>
        <CardContent>
          {!showForm ? (
            <Button
              type="button"
              onClick={() => {
                setError(null);
                setSuccess(null);
                setShowForm(true);
              }}
              className="bg-cyan-700 text-white hover:bg-cyan-800"
            >
              <KeyRound className="mr-2 h-4 w-4" aria-hidden="true" />
              {pinInfo.configured ? "Modifier mon PIN" : "Créer mon PIN"}
            </Button>
          ) : (
            <form onSubmit={handleCreateOrUpdate} className="space-y-5">
              <p id="pin-rules" className="text-sm text-slate-600">
                Choisissez 8 à 64 caractères imprimables, avec au moins une
                lettre ou un chiffre et un caractère spécial. Le PIN est
                individuel et ne peut pas être désactivé.
              </p>

              <div className="space-y-2">
                <label htmlFor="new-pin" className="block text-sm font-medium text-slate-800">
                  Nouveau PIN
                </label>
                <div className="flex gap-2">
                  <Input
                    id="new-pin"
                    name="newPin"
                    type={showPin ? "text" : "password"}
                    value={pin}
                    onChange={(event) => {
                      setPin(event.target.value);
                      setError(null);
                    }}
                    minLength={8}
                    maxLength={64}
                    required
                    autoComplete="new-password"
                    aria-describedby={error ? "pin-rules pin-error" : "pin-rules"}
                    className="min-h-12 text-base"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={showPin ? "Masquer le nouveau PIN" : "Afficher le nouveau PIN"}
                    aria-pressed={showPin}
                    onClick={() => setShowPin((visible) => !visible)}
                  >
                    {showPin ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="confirm-new-pin" className="block text-sm font-medium text-slate-800">
                  Confirmer le nouveau PIN
                </label>
                <div className="flex gap-2">
                  <Input
                    id="confirm-new-pin"
                    name="confirmNewPin"
                    type={showConfirmPin ? "text" : "password"}
                    value={confirmPin}
                    onChange={(event) => {
                      setConfirmPin(event.target.value);
                      setError(null);
                    }}
                    minLength={8}
                    maxLength={64}
                    required
                    autoComplete="new-password"
                    aria-invalid={pinMismatch || undefined}
                    aria-describedby={error ? "pin-rules pin-error" : "pin-rules"}
                    className="min-h-12 text-base"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={
                      showConfirmPin
                        ? "Masquer la confirmation du PIN"
                        : "Afficher la confirmation du PIN"
                    }
                    aria-pressed={showConfirmPin}
                    onClick={() => setShowConfirmPin((visible) => !visible)}
                  >
                    {showConfirmPin ? (
                      <EyeOff aria-hidden="true" />
                    ) : (
                      <Eye aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>

              {error && (
                <p id="pin-error" className="text-sm text-rose-700" role="alert">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    setPin("");
                    setConfirmPin("");
                    setError(null);
                    setShowPin(false);
                    setShowConfirmPin(false);
                  }}
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={actionLoading}
                  className="bg-emerald-700 text-white hover:bg-emerald-800"
                >
                  {actionLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  {pinInfo.configured ? "Enregistrer le nouveau PIN" : "Créer mon PIN"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
