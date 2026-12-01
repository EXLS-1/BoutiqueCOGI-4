"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ROLE_LEVELS, ROLE_META, type Role } from "@/lib/rbac/rbac";
import type { UserStatus } from "@/components/admin/role/types";

const ROLE_BADGE_VARIANTS: Record<
  Role,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning" | "info"
> = {
  SUPER_ADMIN: "default",
  ADMIN: "destructive",
  MANAGER: "warning",
  SUPERVISOR: "info",
  TEAM_LEADER: "success",
  AGENT: "secondary",
  USER: "outline",
  GUEST: "outline",
};

export function RoleBadge({
  role,
  showLevel = true,
}: {
  role: Role;
  showLevel?: boolean;
}) {
  const meta = ROLE_META[role];
  const level = ROLE_LEVELS[role];
  return (
    <Badge variant={ROLE_BADGE_VARIANTS[role]}>
      {showLevel ? <span className="font-mono text-[10px] opacity-80">L{level}</span> : null}
      <span>{meta?.label ?? role}</span>
    </Badge>
  );
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  if (status === "ACTIVE") {
    return <Badge variant="success">Actif</Badge>;
  }
  if (status === "SUSPENDED") {
    return <Badge variant="warning">Suspendu</Badge>;
  }
  return <Badge variant="outline">Archivé</Badge>;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function DateCell({
  iso,
  fallback = "—",
}: {
  iso: string | null | undefined;
  fallback?: string;
}) {
  if (!iso) {
    return <span className="text-xs text-muted-foreground">{fallback}</span>;
  }
  return (
    <time
      dateTime={iso}
      className="font-mono text-xs whitespace-nowrap text-foreground/85"
      title={iso}
    >
      {formatDateTime(iso)}
    </time>
  );
}

export function ActionFeedbackBanner({
  feedback,
  onDismiss,
}: {
  feedback: { type: "success" | "error"; text: string } | null;
  onDismiss?: () => void;
}) {
  if (!feedback) return null;
  const isSuccess = feedback.type === "success";
  return (
    <div
      role={isSuccess ? "status" : "alert"}
      className={
        isSuccess
          ? "flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          : "flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
      }
    >
      <div className="flex items-center gap-2">
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{feedback.text}</span>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs underline underline-offset-2 opacity-75 hover:opacity-100"
        >
          Fermer
        </button>
      ) : null}
    </div>
  );
}

export function SuperAdminOnlyHint({ text }: { text: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-muted-foreground"
      title={text}
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
