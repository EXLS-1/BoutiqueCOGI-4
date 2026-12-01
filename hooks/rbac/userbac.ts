// hooks/rbac/userbac.ts
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  Crown,
  ShieldCheck,
  Briefcase,
  ClipboardCheck,
  Users,
  Truck,
  User as UserIcon,
  UserX,
  type LucideIcon,
} from "lucide-react";
import {
  ROLES,
  ROLE_META,
  isAtLeastRole,
  isStaffRole,
  tryParseRole,
  type Role,
} from "@/lib/rbac/rbac";
import type { SyncedUserDTO } from "@/lib/auth/clerk-sync";

export type RBACUser = SyncedUserDTO;

export interface RoleVisualConfig {
  icon: LucideIcon;
  badgeClassName: string;
}

export interface RBACHookResult {
  user: RBACUser;
  role: Role;
  label: string;
  isLoading: boolean;
  isAuthenticated: boolean;
  visual: RoleVisualConfig;
  isAdmin: boolean;
  isStaff: boolean;
  refresh: () => Promise<void>;
  setUserState: (nextUser: RBACUser) => void;
}

const ROLE_VISUALS: Record<Role, RoleVisualConfig> = {
  [ROLES.SUPER_ADMIN]: {
    icon: Crown,
    badgeClassName: "bg-amber-100 text-amber-900 border-amber-300",
  },
  [ROLES.ADMIN]: {
    icon: ShieldCheck,
    badgeClassName: "bg-rose-100 text-rose-900 border-rose-300",
  },
  [ROLES.MANAGER]: {
    icon: Briefcase,
    badgeClassName: "bg-indigo-100 text-indigo-900 border-indigo-300",
  },
  [ROLES.SUPERVISOR]: {
    icon: ClipboardCheck,
    badgeClassName: "bg-purple-100 text-purple-900 border-purple-300",
  },
  [ROLES.TEAM_LEADER]: {
    icon: Users,
    badgeClassName: "bg-sky-100 text-sky-900 border-sky-300",
  },
  [ROLES.AGENT]: {
    icon: Truck,
    badgeClassName: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  [ROLES.USER]: {
    icon: UserIcon,
    badgeClassName: "bg-cyan-100 text-cyan-900 border-cyan-300",
  },
  [ROLES.GUEST]: {
    icon: UserX,
    badgeClassName: "bg-slate-100 text-slate-700 border-slate-300",
  },
};

function createEmptyUser(role: Role = ROLES.GUEST): RBACUser {
  return {
    id: "",
    clerkId: null,
    avatar: "",
    name: "",
    email: "",
    role,
    prenom: "",
    nom: "",
    postnom: "",
    adresse1: "",
    adresse2: "",
  };
}

export function normalizeUserRole(rawRole: unknown, isAuthenticated: boolean): Role {
  if (!isAuthenticated) return ROLES.GUEST;
  return tryParseRole(rawRole) ?? ROLES.USER;
}

export function useRBAC(): RBACHookResult {
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const [dbUser, setDbUser] = useState<RBACUser | null>(null);
  const [isFetching, setIsFetching] = useState(false);

  const fetchProfile = useCallback(async () => {
    if (!authLoaded) return;

    if (!isSignedIn) {
      setDbUser(null);
      return;
    }

    setIsFetching(true);
    try {
      const res = await fetch("/api/profile", { method: "GET", cache: "no-store" });
      if (!res.ok) {
        setDbUser(null);
        return;
      }

      const data = (await res.json()) as { user?: Partial<RBACUser> };
      if (!data.user) {
        setDbUser(null);
        return;
      }

      const role = normalizeUserRole(data.user.role, true);
      setDbUser({ ...createEmptyUser(role), ...data.user, role });
    } catch {
      setDbUser(null);
    } finally {
      setIsFetching(false);
    }
  }, [authLoaded, isSignedIn]);

  useEffect(() => {
    void Promise.resolve().then(fetchProfile);
  }, [fetchProfile]);

  return useMemo(() => {
    const isAuthenticated = Boolean(authLoaded && isSignedIn && dbUser);
    const resolvedRole = normalizeUserRole(dbUser?.role, isAuthenticated);
    const activeUser = isAuthenticated && dbUser ? dbUser : createEmptyUser(resolvedRole);
    const meta = ROLE_META[resolvedRole];

    return {
      user: activeUser,
      role: resolvedRole,
      label: meta.label,
      isLoading: !authLoaded || (Boolean(isSignedIn) && isFetching && !dbUser),
      isAuthenticated,
      visual: ROLE_VISUALS[resolvedRole],
      isAdmin: isAuthenticated && isAtLeastRole(resolvedRole, ROLES.ADMIN),
      isStaff: isAuthenticated && isStaffRole(resolvedRole),
      refresh: fetchProfile,
      setUserState: setDbUser,
    };
  }, [authLoaded, isSignedIn, dbUser, isFetching, fetchProfile]);
}
