import { redirect } from "next/navigation";
import { getServerRBACSession } from "@/lib/auth/server";
import { PinManagement } from "@/components/admin/admin-shared/admin-pin-management";
import { requiresClerkSecondFactor } from "@/lib/auth/clerk-mfa";

export const metadata = {
  title: "PIN de confirmation | Boutique COGI",
  description: "Configurer votre PIN individuel pour les opérations sensibles.",
};

export default async function ProfilePinSettingsPage() {
  const session = await getServerRBACSession();
  if (!session) {
    redirect("/auth/sign-in?callbackUrl=/profile/security/pin");
  }
  if (
    requiresClerkSecondFactor(session.level) &&
    !session.is2FAVerified
  ) {
    redirect("/auth/verify-2fa");
  }

  return (
    <main className="min-h-screen space-y-8 bg-cyan-50 p-6 md:p-10">
      <header className="border-b border-slate-300 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Sécurité de mon compte
        </h1>
        <p className="mt-2 text-sm text-slate-700">
          Gérez votre PIN individuel de confirmation pour les opérations à fort
          impact.
        </p>
      </header>
      <PinManagement />
    </main>
  );
}
