import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { isClerkMfaEnabled } from "@/lib/auth/clerk-mfa";
import { guardAuth } from "@/lib/auth/server";

interface AdminLayoutProps {
  children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <Suspense fallback={<div className="min-h-screen pt-14">Chargement...</div>}>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}

async function AdminLayoutContent({ children }: AdminLayoutProps) {
  // 1. Authentification & RBAC unifiés
  const authContext = await guardAuth();

  if (!authContext?.isAuthenticated) {
    redirect("/auth/sign-in?callbackUrl=/roles/admin");
  }

  // 2. Vérification 2FA
  if (isClerkMfaEnabled() && !authContext.is2FAVerified) {
    redirect("/roles/admin/security/verify-2fa");
  }

  // 3. Contrôle d'accès strict au périmètre Admin (RBAC Level Check)
  // Niveau 1 et 2 uniquement (ex: 1 = SuperAdmin, 2 = Admin)
  const authLevel = "level" in authContext ? authContext.level : undefined;
  if (typeof authLevel !== "number" || authLevel > 2) {
    redirect("/unauthorized");
  }

  return <>{children}</>;
}
