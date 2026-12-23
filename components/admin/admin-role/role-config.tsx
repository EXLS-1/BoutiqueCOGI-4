"use client";

import * as React from "react";
import { Ban, ChevronDown, ChevronRight, Search, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useAdminStepUp } from "@/components/admin/admin-shared/admin-step-up-provider";
import { Switch } from "@/components/ui/switch";
import {
  SortableTableHead,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRegion,
  TableRow,
  type SortDirection,
} from "@/components/ui/table";
import { ROLES, canManageRole } from "@/lib/rbac/rbac";
import {
  blockRoleConfigAction,
  toggleRoleActiveAction,
  toggleRoleSystemAction,
  unblockRoleConfigAction,
} from "@/server/actions/admin-role-actions";
import {
  ActionFeedbackBanner,
  DateCell,
  RoleBadge,
  UserStatusBadge,
} from "@/components/admin/admin-role/role-badges";
import type {
  AdminActorDTO,
  RoleConfigRowDTO,
} from "@/components/admin/admin-role/types";

type SortColumn = "level" | "isActive" | "updatedAt" | "blockedAt";

interface RoleConfigPanelProps {
  actor: AdminActorDTO;
  configs: RoleConfigRowDTO[];
}

export function RoleConfigPanel({ actor, configs }: RoleConfigPanelProps) {
  const isSuperAdmin = actor.role === ROLES.SUPER_ADMIN;
  const requestStepUpPin = useAdminStepUp();
  const captionId = React.useId();

  const [accountQuery, setAccountQuery] = React.useState("");
  const [activeFilter, setActiveFilter] = React.useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [expandedRole, setExpandedRole] = React.useState<string | null>(null);
  const [sortCol, setSortCol] = React.useState<SortColumn>("level");
  const [sortDir, setSortDir] = React.useState<SortDirection>("ascending");
  const [sortStatusText, setSortStatusText] = React.useState("");

  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const [blockModalRole, setBlockModalRole] = React.useState<RoleConfigRowDTO | null>(null);
  const [unblockModalRole, setUnblockModalRole] = React.useState<RoleConfigRowDTO | null>(null);
  const [reasonInput, setReasonInput] = React.useState("");

  const handleSort = (col: SortColumn, label: string) => {
    const nextDir: SortDirection =
      sortCol === col && sortDir === "ascending" ? "descending" : "ascending";
    setSortCol(col);
    setSortDir(nextDir);
    setSortStatusText(
      `Trié par ${label}, ordre ${nextDir === "ascending" ? "croissant" : "décroissant"}.`,
    );
  };

  const filteredAndSorted = React.useMemo(() => {
    const q = accountQuery.trim().toLowerCase();
    const filtered = configs.filter((rc) => {
      if (activeFilter === "ACTIVE" && !rc.isActive) return false;
      if (activeFilter === "INACTIVE" && rc.isActive) return false;
      if (!q) return true;
      const matchesRole = rc.role.toLowerCase().includes(q);
      const matchesLinkedAccount = rc.linkedAccounts.some(
        (acc) =>
          acc.email.toLowerCase().includes(q) ||
          (acc.name?.toLowerCase().includes(q) ?? false) ||
          (acc.username?.toLowerCase().includes(q) ?? false),
      );
      return matchesRole || matchesLinkedAccount;
    });

    const factor = sortDir === "ascending" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortCol) {
        case "level":
          return factor * (a.level - b.level);
        case "isActive":
          return factor * (Number(a.isActive) - Number(b.isActive));
        case "updatedAt": {
          const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
          const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
          return factor * (ta - tb);
        }
        case "blockedAt": {
          const ta = a.blockedAt ? Date.parse(a.blockedAt) : 0;
          const tb = b.blockedAt ? Date.parse(b.blockedAt) : 0;
          return factor * (ta - tb);
        }
      }
    });
  }, [configs, accountQuery, activeFilter, sortCol, sortDir]);

  const handleToggleSystem = async (rc: RoleConfigRowDTO, next: boolean) => {
    const stepUpPin = await requestStepUpPin("Modifier la configuration système d'un rôle");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await toggleRoleSystemAction({
        role: rc.role,
        value: next,
        stepUpPin,
      });
      setFeedback(
        res.ok
          ? { type: "success", text: res.message }
          : { type: "error", text: res.error },
      );
    });
  };

  const handleToggleActive = async (rc: RoleConfigRowDTO, next: boolean) => {
    const stepUpPin = await requestStepUpPin("Modifier l'activation d'un rôle");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await toggleRoleActiveAction({
        role: rc.role,
        value: next,
        stepUpPin,
      });
      setFeedback(
        res.ok
          ? { type: "success", text: res.message }
          : { type: "error", text: res.error },
      );
    });
  };

  const submitBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockModalRole) return;
    const stepUpPin = await requestStepUpPin("Bloquer un rôle");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await blockRoleConfigAction({
        role: blockModalRole.role,
        reason: reasonInput,
        stepUpPin,
      });
      if (res.ok) {
        setFeedback({ type: "success", text: res.message });
        setBlockModalRole(null);
        setReasonInput("");
      } else {
        setFeedback({ type: "error", text: res.error });
      }
    });
  };

  const submitUnblock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unblockModalRole) return;
    const stepUpPin = await requestStepUpPin("Débloquer un rôle");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await unblockRoleConfigAction({
        role: unblockModalRole.role,
        reason: reasonInput,
        stepUpPin,
      });
      if (res.ok) {
        setFeedback({ type: "success", text: res.message });
        setUnblockModalRole(null);
        setReasonInput("");
      } else {
        setFeedback({ type: "error", text: res.error });
      }
    });
  };

  return (
    <section aria-labelledby={captionId} className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id={captionId} className="text-base font-semibold tracking-tight">
            Visibilité d&apos;activité &amp; traçabilité RoleConfig (rôles 2 à 6)
          </h2>
          <p className="text-xs text-muted-foreground">
            Suivi exhaustif de isSystem, isActive, createdAt, updatedAt, blockedAt, blockedReason,
            unblockedAt et unblockedReason par rôle et comptes rattachés.
          </p>
        </div>
      </div>

      <ActionFeedbackBanner
        feedback={feedback}
        onDismiss={() => setFeedback(null)}
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={accountQuery}
            onChange={(e) => setAccountQuery(e.target.value)}
            placeholder="Filtrer par rôle ou compte rattaché (e-mail, nom)…"
            aria-label="Filtrer par rôle ou compte rattaché"
            className="h-9 pl-9"
          />
        </div>

        <Select
          value={activeFilter}
          onValueChange={(value) =>
            setActiveFilter(value as "ALL" | "ACTIVE" | "INACTIVE")
          }
          aria-label="Filtrer par état d'activité"
        >
          <option value="ALL">Tous les rôles (2 à 6)</option>
          <option value="ACTIVE">Rôles actifs (isActive = true)</option>
          <option value="INACTIVE">Rôles désactivés / bloqués</option>
        </Select>
      </div>

      <div role="status" className="sr-only">
        {sortStatusText}
      </div>

      <TableRegion labelledBy={captionId}>
        <Table className="min-w-[1160px]">
          <TableCaption>
            Visibilité d&apos;activité RoleConfig pour les rôles 2 à 6 et comptes associés
          </TableCaption>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                label="Rôle (2–6)"
                active={sortCol === "level"}
                direction={sortDir}
                onSort={() => handleSort("level", "Niveau de rôle")}
              />
              <TableHead>Comptes liés</TableHead>
              <TableHead>isSystem</TableHead>
              <SortableTableHead
                label="isActive"
                active={sortCol === "isActive"}
                direction={sortDir}
                onSort={() => handleSort("isActive", "isActive")}
              />
              <TableHead>createdAt</TableHead>
              <SortableTableHead
                label="updatedAt"
                active={sortCol === "updatedAt"}
                direction={sortDir}
                onSort={() => handleSort("updatedAt", "updatedAt")}
              />
              <SortableTableHead
                label="blockedAt / blockedReason"
                active={sortCol === "blockedAt"}
                direction={sortDir}
                onSort={() => handleSort("blockedAt", "blockedAt")}
              />
              <TableHead>unblockedAt / unblockedReason</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAndSorted.map((rc) => {
              const canManageTarget = canManageRole(actor.role, rc.role);
              const isExpanded = expandedRole === rc.role;

              return (
                <React.Fragment key={rc.id}>
                  <TableRow>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <div className="flex items-center gap-1.5">
                          <RoleBadge role={rc.role} />
                          {!rc.isPersisted ? (
                            <Badge variant="outline">Contrat</Badge>
                          ) : null}
                        </div>
                        <span className="max-w-56 text-[11px] text-muted-foreground">
                          {rc.description}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedRole(isExpanded ? null : rc.role)
                        }
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{rc.linkedAccounts.length} compte(s)</span>
                      </button>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={rc.isSystem}
                          disabled={!isSuperAdmin || isPending}
                          aria-label={`Basculer isSystem pour ${rc.role}`}
                          onCheckedChange={(checked) => handleToggleSystem(rc, checked)}
                        />
                        <span className="font-mono text-xs">
                          {rc.isSystem ? "true" : "false"}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={rc.isActive}
                          disabled={!canManageTarget || isPending}
                          aria-label={`Basculer isActive pour ${rc.role}`}
                          onCheckedChange={(checked) => handleToggleActive(rc, checked)}
                        />
                        <Badge variant={rc.isActive ? "default" : "destructive"}>
                          {rc.isActive ? "Actif" : "Inactif"}
                        </Badge>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5 text-xs">
                        <DateCell iso={rc.createdAt} />
                        {rc.createdByLabel ? (
                          <div className="text-[11px] text-muted-foreground">
                            Par {rc.createdByLabel}
                          </div>
                        ) : null}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5 text-xs">
                        <DateCell iso={rc.updatedAt} />
                        {rc.updatedByLabel ? (
                          <div className="text-[11px] text-muted-foreground">
                            Par {rc.updatedByLabel}
                          </div>
                        ) : null}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5 text-xs">
                        <DateCell iso={rc.blockedAt} />
                        {rc.blockedReason ? (
                          <p
                            className="max-w-44 truncate text-xs text-muted-foreground"
                            title={rc.blockedReason}
                          >
                            {rc.blockedReason}
                          </p>
                        ) : null}
                        {rc.blockedByLabel ? (
                          <div className="text-[11px] text-muted-foreground">
                            Par {rc.blockedByLabel}
                          </div>
                        ) : null}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5 text-xs">
                        <DateCell iso={rc.unblockedAt} />
                        {rc.unblockedReason ? (
                          <p
                            className="max-w-44 truncate text-xs text-muted-foreground"
                            title={rc.unblockedReason}
                          >
                            {rc.unblockedReason}
                          </p>
                        ) : null}
                        {rc.unblockedByLabel ? (
                          <div className="text-[11px] text-muted-foreground">
                            Par {rc.unblockedByLabel}
                          </div>
                        ) : null}
                      </div>
                    </TableCell>

                    <TableCell className="text-right">
                      {canManageTarget ? (
                        rc.isActive ? (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isPending}
                            onClick={() => {
                              setReasonInput("");
                              setBlockModalRole(rc);
                            }}
                          >
                            <Ban className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            Bloquer
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => {
                              setReasonInput("");
                              setUnblockModalRole(rc);
                            }}
                          >
                            <Unlock className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            Débloquer
                          </Button>
                        )
                      ) : (
                        <span className="text-xs text-muted-foreground">Protégé</span>
                      )}
                    </TableCell>
                  </TableRow>

                  {/* Sous-vue détaillée des comptes spécifiques rattachés à ce rôle */}
                  {isExpanded ? (
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={9} className="p-4">
                        <div className="space-y-2">
                          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Visibilité d&apos;activité des comptes pour {rc.role}
                          </div>
                          {rc.linkedAccounts.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Aucun compte spécifique actuellement rattaché au rôle {rc.role}.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                              {rc.linkedAccounts.map((acc) => (
                                <div
                                  key={acc.userId}
                                  className="rounded-lg border border-border bg-card p-3 text-xs space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium truncate">
                                      {acc.name || acc.username || acc.email}
                                    </span>
                                    <UserStatusBadge status={acc.userStatus} />
                                  </div>
                                  <div className="text-muted-foreground truncate">
                                    {acc.email}
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                                    <Badge
                                      variant={acc.isBlocked ? "destructive" : "default"}
                                    >
                                      {acc.isBlocked ? "Compte bloqué" : "Assignation active"}
                                    </Badge>
                                    <span className="text-[11px] text-muted-foreground">
                                      Vérifié : <DateCell iso={acc.lastVerifiedAt} />
                                    </span>
                                  </div>
                                  {acc.isBlocked && acc.blockedReason ? (
                                    <p className="text-[11px] text-red-600">
                                      Motif : {acc.blockedReason}
                                    </p>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>
      </TableRegion>

      {/* Modale blocage RoleConfig */}
      <Dialog
        open={Boolean(blockModalRole)}
        onOpenChange={(open) => setBlockModalRole(open ? blockModalRole : null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bloquer le rôle {blockModalRole?.role ?? ""}</DialogTitle>
            <DialogDescription>
              Passe isActive à false et horodate blockedAt / blockedReason.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitBlock} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rc-block-reason">blockedReason</Label>
            <Input
              id="rc-block-reason"
              required
              minLength={3}
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder="Ex. Suspension temporaire des opérations d'équipe"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => setBlockModalRole(null)}
            >
              Annuler
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? "Enregistrement…" : "Confirmer le blocage"}
            </Button>
          </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modale déblocage RoleConfig */}
      <Dialog
        open={Boolean(unblockModalRole)}
        onOpenChange={(open) => setUnblockModalRole(open ? unblockModalRole : null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Débloquer le rôle {unblockModalRole?.role ?? ""}</DialogTitle>
            <DialogDescription>
              Réactive isActive à true et horodate unblockedAt / unblockedReason.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitUnblock} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rc-unblock-reason">unblockedReason</Label>
            <Input
              id="rc-unblock-reason"
              required
              minLength={3}
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder="Ex. Audit terminé, reprise normale de l'activité"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              autoFocus
              onClick={() => setUnblockModalRole(null)}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Réactivation…" : "Confirmer le déblocage"}
            </Button>
          </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
