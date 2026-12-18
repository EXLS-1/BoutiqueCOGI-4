// components/sidebar/sidebar-server.tsx

import { currentUser } from "@clerk/nextjs/server";
import { ROLE_LEVELS } from "@/lib/rbac/rbac";
import SidebarClient, {
  type PortalLink,
  type SidebarLinkItem,
  type SidebarUserData,
} from "@/components/sidebar/sidebar";

type RoleKey = keyof typeof ROLE_LEVELS;

const NAVIGATION_LINKS: readonly SidebarLinkItem[] = [
  { href: "/profile", label: "Mon Profile", iconKey: "user" },
  { href: "/", label: "Favoris", iconKey: "heart" },
  { href: "/", label: "Panier", iconKey: "cart" },
  { href: "/", label: "Commande", iconKey: "bag" },
  { href: "/", label: "Paiement", iconKey: "card" },
  { href: "/", label: "Livraison", iconKey: "truck" },
] as const;

const PORTAL_BY_ROLE: Partial<Record<RoleKey, PortalLink>> = {
  SUPER_ADMIN: { href: "/roles/admin", label: "Portail Admin" },
  ADMIN: { href: "/roles/admin", label: "Portail Admin" },
  MANAGER: { href: "/roles/manager", label: "Portail Manager" },
  SUPERVISOR: { href: "/roles/supervisor", label: "Portail Supervisor" },
  TEAM_LEADER: { href: "/roles/team-leader", label: "Portail Team-leader" },
  AGENT: { href: "/roles/agent", label: "Portail Agent" },
};

function isValidRole(role: unknown): role is RoleKey {
  if (typeof role !== "string") return false;
  if (!Object.prototype.hasOwnProperty.call(ROLE_LEVELS, role)) return false;

  const level = ROLE_LEVELS[role as RoleKey];
  return typeof level === "number" && level >= 1 && level <= 6;
}

function buildFullName(
  firstName: string | null | undefined,
  lastName: string | null | undefined
): string {
  const parts = [firstName, lastName]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean);

  return parts.length > 0 ? parts.join(" ") : "Utilisateur";
}

export default async function Sidebar() {
  const user = await currentUser();
  const rawRole = user?.publicMetadata?.role;

  // Masquer totalement la sidebar pour le rôle GUEST
  if (rawRole === "GUEST") {
    return null;
  }

  const validRole = isValidRole(rawRole) ? rawRole : null;
  const roleLevel = validRole ? ROLE_LEVELS[validRole] : null;
  const portal = validRole ? (PORTAL_BY_ROLE[validRole] ?? null) : null;

  const primaryEmail =
    user?.emailAddresses.find((email) => email.id === user.primaryEmailAddressId)
      ?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress ??
    "";

  const userData: SidebarUserData = {
    fullName: buildFullName(user?.firstName, user?.lastName),
    email: primaryEmail,
    role: validRole,
    roleLevel,
    isSignedIn: Boolean(user),
  };

  return (
    <SidebarClient
      links={NAVIGATION_LINKS}
      portal={portal}
      user={userData}
    />
  );
}
