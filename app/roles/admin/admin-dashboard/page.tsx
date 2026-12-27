// app/roles/admin/admin-dashboard/page.tsx

// Page PROXY — vérifie l'autorisation AVANT tout rendu
// Pas de middleware, pas de client-side check — tout côté serveur

import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerRBACSession } from "@/lib/auth/server";
import { DashboardShell } from "@/components/admin/dashboard-shell";
import { DashboardContent } from "@/components/admin/dashboard-content";
import { getPinInfo } from "@/lib/pin/admin-pin";

export default async function DashboardPage() {
  const session = await getServerRBACSession();

  // Non authentifié → login
  if (!session) {
    redirect("/auth/sign-in?callbackUrl=/roles/admin/admin-dashboard");
  }

  // Le dashboard est STRICTEMENT réservé au staff Admin (niveaux 1-2).
  // Reject malformed levels as well as roles outside the allowed range.
  if (
    !Number.isInteger(session.level) ||
    session.level < 1 ||
    session.level > 2
  ) {
    redirect("/unauthorized");
  }

  const pinInfo = await getPinInfo(session.userId);

  // ✅ Level 1-2 : rendu du contenu dashboard
  return (
    <DashboardShell
      userName={session.user.name}
      userEmail={session.user.email}
      userImage={session.user.image}
    >
      {!pinInfo.configured && (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span>
            Votre PIN individuel de confirmation (step-up) n&apos;est pas encore configuré.
          </span>
          <Link
            href="/roles/admin/admin-security/pin"
            className="font-medium underline underline-offset-4 hover:text-amber-700"
          >
            Configurer mon PIN
          </Link>
        </div>
      )}
      <div className="mt-8 sticky top-28 self-start">
        <DashboardContent session={session} />
      </div>
    </DashboardShell>
  );
}
