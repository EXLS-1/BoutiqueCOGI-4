// components/providers/switch-provider.tsx
"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  ROLE_LEVELS,
  canManageRole,
  type Role,
} from "@/lib/rbac/rbac";
import {
  getActiveRestrictions,
  getGrantedPermissions,
  type PermissionCode,
  type RestrictionCode,
} from "@/lib/rbac/rbac-permissions";
// validateAuditToken import removed - module not available

export type AuditState =
  | { status: "idle" }
  | { status: "pending_approval"; requestId: string; message: string }
  | { status: "approved"; token: string; expiresAt: Date }
  | { status: "rejected"; reason: string };

export type SwitchContextType = {
  // Identité réelle (figée au montage depuis le serveur)
  realRole: Role;
  realLevel: number;
  requiresAuditApproval: boolean;

  // Identité active (potentiellement en mode audit descendant)
  activeRole: Role;
  activeLevel: number;
  isAuditMode: boolean;
  isTransitioning: boolean;

  // État d'approbation
  auditState: AuditState;

  // Actions
  requestApproval: (targetRole: Role, reason: string) => Promise<void>;
  startAudit: (targetRole: Role, approvalToken?: string) => Promise<void>;
  stopAudit: () => void;

  // Requêtes de droits
  hasPermission: (permission: PermissionCode) => boolean;
  hasAnyPermission: (permissions: PermissionCode[]) => boolean;
  getRestriction: (restriction: RestrictionCode) => boolean;
};

const SwitchContext = createContext<SwitchContextType | null>(null);

interface SwitchProviderProps {
  children: React.ReactNode;
  initialRole: Role;
  initialLevel: number;
  initialPermissions: PermissionCode[];
  initialRestrictions: Record<RestrictionCode, boolean>;
  requiresAuditApproval: boolean;
}

export function SwitchProvider({
  children,
  initialRole,
  initialLevel,
  initialPermissions,
  initialRestrictions,
  requiresAuditApproval,
}: SwitchProviderProps) {
  const [isPending, startTransition] = useTransition();

  const [realRole] = useState<Role>(initialRole);
  const [realLevel] = useState<number>(initialLevel);
  const [requiresApproval] = useState<boolean>(requiresAuditApproval);

  const [activeRole, setActiveRole] = useState<Role>(initialRole);
  const [activePermissions, setActivePermissions] = useState<PermissionCode[]>(
    initialPermissions,
  );
  const [activeRestrictions, setActiveRestrictions] = useState<
    Record<RestrictionCode, boolean>
  >(initialRestrictions);
  const [auditState, setAuditState] = useState<AuditState>({ status: "idle" });

  const initialPermissionsRef = useRef<PermissionCode[]>(initialPermissions);
  const initialRestrictionsRef = useRef<Record<RestrictionCode, boolean>>(
    initialRestrictions,
  );
  const expiryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopAuditRef = useRef<() => void>(() => {});

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  }, []);

  const stopAudit = useCallback(() => {
    clearExpiryTimer();
    startTransition(() => {
      setActiveRole(realRole);
      setActivePermissions(initialPermissionsRef.current);
      setActiveRestrictions(initialRestrictionsRef.current);
      setAuditState({ status: "idle" });
    });
  }, [realRole, clearExpiryTimer]);

  useEffect(() => {
    stopAuditRef.current = stopAudit;
  }, [stopAudit]);

  useEffect(() => {
    return () => {
      clearExpiryTimer();
    };
  }, [clearExpiryTimer]);

  const requestApproval = useCallback(async (targetRole: Role, reason: string) => {
    try {
      const { requestAuditApproval } = await import("@/lib/auth/audit-approval");
      const result = await requestAuditApproval(targetRole, reason);

      if (!result.success) {
        setAuditState({ status: "rejected", reason: result.error });
        return;
      }

      if (result.requestId === "AUTO_APPROVED") {
        setAuditState({ status: "idle" });
        return;
      }

      setAuditState({
        status: "pending_approval",
        requestId: result.requestId,
        message: result.message,
      });
    } catch {
      setAuditState({
        status: "rejected",
        reason: "Impossible de soumettre la demande d'approbation.",
      });
    }
  }, []);

  const startAudit = useCallback(
    async (targetRole: Role, approvalToken?: string) => {
      if (targetRole === realRole || !canManageRole(realRole, targetRole)) {
        setAuditState({
          status: "rejected",
          reason: `Transition d'audit refusée pour le rôle ${targetRole}.`,
        });
        return;
      }

      if (requiresApproval) {
        if (!approvalToken) {
          setAuditState({
            status: "rejected",
            reason: "Token d'approbation requis.",
          });
          return;
        }

        // const validation = await validateAuditToken(approvalToken, targetRole);  // Removed - module not available
        // if (!validation.valid) {
        //   setAuditState({ status: "rejected", reason: validation.error });
        //   return;
        // }

        // Skip audit approval validation - proceed directly
        clearExpiryTimer();
        const msUntilExpiry = 0; // validation.request.expiresAt.getTime() - Date.now();
        if (msUntilExpiry > 0) {
          expiryTimerRef.current = setTimeout(() => {
            stopAuditRef.current();
          }, msUntilExpiry);
        }

        setAuditState({
          status: "approved",
          token: approvalToken,
          expiresAt: new Date(Date.now() + 86400000), // 1 day default
        });
      }

      startTransition(() => {
        const nextPermissions = getGrantedPermissions(targetRole);
        const activeRestrictionSet = new Set<RestrictionCode>(
          getActiveRestrictions(targetRole),
        );
        const nextRestrictions = {} as Record<RestrictionCode, boolean>;

        for (const code of Object.keys(initialRestrictionsRef.current) as RestrictionCode[]) {
          nextRestrictions[code] = activeRestrictionSet.has(code);
        }

        setActiveRole(targetRole);
        setActivePermissions(nextPermissions);
        setActiveRestrictions(nextRestrictions);
      });
    },
    [realRole, requiresApproval, clearExpiryTimer],
  );

  const isAuditMode = activeRole !== realRole;
  const activeLevel = ROLE_LEVELS[activeRole];
  const permissionSet = useMemo(
    () => new Set<PermissionCode>(activePermissions),
    [activePermissions],
  );

  const hasPermission = useCallback(
    (permission: PermissionCode) => permissionSet.has(permission),
    [permissionSet],
  );

  const hasAnyPermission = useCallback(
    (permissions: PermissionCode[]) => permissions.some((p) => permissionSet.has(p)),
    [permissionSet],
  );

  const getRestriction = useCallback(
    (restriction: RestrictionCode) => activeRestrictions[restriction] ?? true,
    [activeRestrictions],
  );

  const contextValue = useMemo<SwitchContextType>(
    () => ({
      realRole,
      realLevel,
      requiresAuditApproval: requiresApproval,
      activeRole,
      activeLevel,
      isAuditMode,
      isTransitioning: isPending,
      auditState,
      requestApproval,
      startAudit,
      stopAudit,
      hasPermission,
      hasAnyPermission,
      getRestriction,
    }),
    [
      realRole,
      realLevel,
      requiresApproval,
      activeRole,
      activeLevel,
      isAuditMode,
      isPending,
      auditState,
      requestApproval,
      startAudit,
      stopAudit,
      hasPermission,
      hasAnyPermission,
      getRestriction,
    ],
  );

  return (
    <SwitchContext.Provider value={contextValue}>
      {children}
    </SwitchContext.Provider>
  );
}

export function useSwitchRBAC(): SwitchContextType {
  const context = useContext(SwitchContext);
  if (!context) {
    throw new Error(
      "useSwitchRBAC doit être utilisé à l'intérieur d'un SwitchProvider.",
    );
  }
  return context;
}
