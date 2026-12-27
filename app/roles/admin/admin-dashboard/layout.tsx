// app/roles/admin/admin-dashboard/layout.tsx
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getServerRBACSession } from "@/lib/auth/server";
import {
  ROLE_LEVELS,
  isAdminOrSuperAdmin,
  tryParseRole,
  type Role,
} from "@/lib/rbac/rbac";
import {
  PERMISSIONS,
  RESTRICTION_MATRIX,
  getGrantedPermissions,
  type PermissionCode,
} from "@/lib/rbac/rbac-permissions";
import { SwitchProvider } from "@/components/providers/switch-providers";

type DashboardLayoutProps = { children: ReactNode };

export default async function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const session = await getServerRBACSession();
  if (!session) {
    redirect("/auth/sign-in?callbackUrl=/roles/admin/admin-dashboard");
  }

  const role: Role | null = tryParseRole(session.roleCode);
  if (
    !role ||
    !Number.isInteger(session.level) ||
    session.level < 1 ||
    session.level > 2 ||
    ROLE_LEVELS[role] !== session.level
  ) {
    redirect("/unauthorized");
  }

  const rawPermissions: string[] =
    session.effectivePermissions.size > 0
      ? Array.from(session.effectivePermissions)
      : getGrantedPermissions(role);
  const initialRestrictions = RESTRICTION_MATRIX[role];
  const requiresAuditApproval = isAdminOrSuperAdmin(role);

  // Normalize any legacy auditlog permission spelling against the canonical catalog.
  const isPermissionCode = (code: string): code is PermissionCode =>
    Object.hasOwn(PERMISSIONS, code);
  const safeInitialPermissions: PermissionCode[] = rawPermissions.flatMap(
    (permission: string) => {
      const normalized =
        permission === "auditlog:view-logs" ? "audit:view-logs" : permission;
      return isPermissionCode(normalized) ? [normalized] : [];
    },
  );

  return (
    <SwitchProvider
      initialRole={role}
      initialLevel={session.level}
      initialPermissions={safeInitialPermissions}
      initialRestrictions={initialRestrictions}
      requiresAuditApproval={requiresAuditApproval}
    >
      {children}
    </SwitchProvider>
  );
}
