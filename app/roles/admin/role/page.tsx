// app/roles/admin/role/page.tsx

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RoleAssignmentPanel } from "@/components/admin/role/role-assignment";
import { RoleConfigPanel } from "@/components/admin/role/role-config";
import { RolePermissionPanel } from "@/components/admin/role/role-permission";
import { requireAdminRoleActor } from "@/lib/rbac/server-auth";
import { db } from "@/prisma/db";

export default async function RolePage() {
  // Vérification d'autorisation : seuls SUPER_ADMIN et ADMIN
  const actor = await requireAdminRoleActor();

  // Chargement des données depuis Prisma (source unique de vérité)
  const roleAssignmentCollection = db.orm.public.RoleAssignment;
  const roleConfigCollection = db.orm.public.RoleConfig;

  const assignments = await roleAssignmentCollection.findMany({
    include: {
      user: true,
      roleConfig: true,
    },
    orderBy: { assignedAt: "desc" },
  });

  const roleConfigs = await roleConfigCollection.findMany({
    include: {
      linkedAccounts: true,
    },
    orderBy: { role: "asc" },
  });

  return (
    <div className="p-4">
      <h1 className="mb-4 text-2xl font-bold">Gestion des rôles</h1>

      <Tabs defaultValue="assignment">
        <TabsList>
          <TabsTrigger value="assignment">Assignation de rôles</TabsTrigger>
          <TabsTrigger value="config">Configuration de rôle</TabsTrigger>
          <TabsTrigger value="permission">Permissions</TabsTrigger>
        </TabsList>

        <TabsContent value="assignment">
          <RoleAssignmentPanel actor={actor} rows={assignments} />
        </TabsContent>

        <TabsContent value="config">
          <RoleConfigPanel actor={actor} configs={roleConfigs} />
        </TabsContent>

        <TabsContent value="permission">
          <RolePermissionPanel actor={actor} />
        </TabsContent>
      </Tabs>
    </div>
  );
}