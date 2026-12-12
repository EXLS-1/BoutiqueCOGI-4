// app/roles/admin/role/page.tsx

import { Suspense } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RoleAssignmentPanel } from "@/components/admin/admin-role/role-assignment";
import { RoleConfigPanel } from "@/components/admin/admin-role/role-config";
import { RolePermissionPanel } from "@/components/admin/admin-role/role-permission";
import { requireAdminRoleActor } from "@/lib/rbac/server-auth";
import { loadRoleAdminWorkspaceData } from "@/lib/rbac/admin-role-queries";

export default function RolePage() {
  return (
    <Suspense fallback={<RolePageFallback />}>
      <RolePageContent />
    </Suspense>
  );
}

function RolePageFallback() {
  return (
    <div
      className="space-y-4 p-4"
      aria-busy="true"
      aria-label="Chargement de la gestion des rôles"
    >
      <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="h-10 animate-pulse rounded bg-muted" />
      <div className="h-72 animate-pulse rounded bg-muted" />
    </div>
  );
}

async function RolePageContent() {
  // Vérification d'autorisation : seuls SUPER_ADMIN et ADMIN
  const actor = await requireAdminRoleActor();

  const workspace = await loadRoleAdminWorkspaceData(actor);

  return (
    <div className="p-4">
      <h1 className="mb-4 text-2xl font-bold">Gestion des rôles</h1>

      <Tabs defaultValue="assignment">
        <TabsList label="Gestion des rôles">
          <TabsTrigger value="assignment">Assignation de rôles</TabsTrigger>
          <TabsTrigger value="config">Configuration de rôle</TabsTrigger>
          <TabsTrigger value="permission">Permissions</TabsTrigger>
        </TabsList>

        <TabsContent value="assignment">
          <RoleAssignmentPanel
            actor={actor}
            rows={workspace.assignments}
            assignableAccounts={workspace.assignableAccounts}
          />
        </TabsContent>

        <TabsContent value="config">
          <RoleConfigPanel actor={actor} configs={workspace.roleConfigs} />
        </TabsContent>

        <TabsContent value="permission">
          <RolePermissionPanel
            actor={actor}
            permissions={workspace.permissionsCatalog}
            rolePermissions={workspace.rolePermissions}
            dbError={workspace.dbError}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}