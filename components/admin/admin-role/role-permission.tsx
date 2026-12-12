
import { ROLE_META } from "@/lib/rbac/rbac";
import {
  MANAGED_ROLES_2_TO_6,
  type AdminActorDTO,
  type PermissionCatalogRowDTO,
  type RolePermissionEntryDTO,
} from "@/components/admin/admin-role/types";

type RolePermissionPanelProps = {
  actor: AdminActorDTO;
  permissions: PermissionCatalogRowDTO[];
  rolePermissions: RolePermissionEntryDTO[];
  dbError: string | null;
};

export function RolePermissionPanel({
  actor,
  permissions,
  rolePermissions,
  dbError,
}: RolePermissionPanelProps) {
  const permissionsByRole = new Map(
    rolePermissions.map((entry) => [entry.role, new Set(entry.grantedCodes)]),
  );
  const sortedPermissions = [...permissions].sort(
    (a, b) =>
      a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-xl font-semibold text-emerald-400">Matrice des permissions</h2>
        <p className="text-sm text-muted-foreground">
          Permissions effectives selon le contrat, consultées par {actor.role}.
        </p>
      </header>

      {dbError && (
        <p role="status" className="rounded-md border p-3 text-sm">
          La base RBAC n’est pas disponible ; affichage des permissions du
          contrat. Détail : {dbError}
        </p>
      )}

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full table-auto caption-bottom">
          <caption className="p-3 text-left text-sm text-muted-foreground">
            Permissions pour les rôles administratifs et opérationnels.
          </caption>
          <thead>
            <tr className="border-b">
              <th scope="col" className="p-2 bg-cyan-100 text-left font-medium text-bold text-cyan-500">
                Permission
              </th>
              {MANAGED_ROLES_2_TO_6.map((role) => (
                <th key={role} scope="col" className="p-2 bg-cyan-100 text-left font-medium text-bold text-cyan-500">
                  {ROLE_META[role].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedPermissions.map((permission) => (
              <tr key={permission.code} className="border-b last:border-0">
                <th scope="row" className="p-2 text-left font-normal">
                  <span className="block font-medium">{permission.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {permission.code}
                  </span>
                </th>
                {MANAGED_ROLES_2_TO_6.map((role) => {
                  const granted =
                    permissionsByRole.get(role)?.has(permission.code) ?? false;
                  return (
                    <td
                      key={role}
                      className="p-2"
                      aria-label={`${ROLE_META[role].label}: ${granted ? "accordée" : "refusée"}`}
                    >
                      {granted ? "Accordée" : "Refusée"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}