"use client";

import * as React from "react";
import {
  Ban,
  CheckCheck,
  Search,
  ShieldCheck,
  Unlock,
  UserPlus,
} from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAdminStepUp } from "@/components/admin/admin-shared/admin-step-up-provider";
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
import {
  ROLES,
  ROLE_LEVELS,
  ROLE_META,
  canAssignRole,
  canManageRole,
} from "@/lib/rbac/rbac";
import {
  assignRoleAction,
  blockRoleAssignmentAction,
  unblockRoleAssignmentAction,
  verifyRoleAssignmentAction,
} from "@/server/actions/admin-role-actions";
import {
  ActionFeedbackBanner,
  DateCell,
  RoleBadge,
  SuperAdminOnlyHint,
  UserStatusBadge,
} from "@/components/admin/admin-role/role-badges";
import {
  MANAGED_ROLES_2_TO_6,
  type AdminActorDTO,
  type AssignableAccountDTO,
  type ManagedRole,
  type RoleAssignmentRowDTO,
} from "@/components/admin/admin-role/types";

type SortColumn = "account" | "level" | "assignedAt" | "lastVerifiedAt" | "status";

const collator = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

interface RoleAssignmentProps {
  actor: AdminActorDTO;
  rows: RoleAssignmentRowDTO[];
  assignableAccounts: AssignableAccountDTO[];
}

export function RoleAssignmentPanel({
  actor,
  rows,
  assignableAccounts,
}: RoleAssignmentProps) {
  const isSuperAdmin = actor.role === ROLES.SUPER_ADMIN;
  const requestStepUpPin = useAdminStepUp();
  const captionId = React.useId();

  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<string>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | "ACTIVE" | "BLOCKED" | "UNVERIFIED"
  >("ALL");
  const [sortCol, setSortCol] = React.useState<SortColumn>("level");
  const [sortDir, setSortDir] = React.useState<SortDirection>("ascending");
  const [sortStatusText, setSortStatusText] = React.useState("");

  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = React.useTransition();

  // Modales
  const [assignModalOpen, setAssignModalOpen] = React.useState(false);
  const [assignUserId, setAssignUserId] = React.useState<string>("");
  const [assignTargetRole, setAssignTargetRole] = React.useState<ManagedRole | "USER">("AGENT");
  const [assignReason, setAssignReason] = React.useState("");

  const [blockTarget, setBlockTarget] = React.useState<RoleAssignmentRowDTO | null>(null);
  const [blockReason, setBlockReason] = React.useState("");
  const [blockUntil, setBlockUntil] = React.useState("");

  const [unblockTarget, setUnblockTarget] = React.useState<RoleAssignmentRowDTO | null>(null);
  const [unblockReason, setUnblockReason] = React.useState("");

  const handleSort = (col: SortColumn, label: string) => {
    const nextDir: SortDirection =
      sortCol === col && sortDir === "ascending" ? "descending" : "ascending";
    setSortCol(col);
    setSortDir(nextDir);
    setSortStatusText(
      `TriÃ© par ${label}, ordre ${nextDir === "ascending" ? "croissant" : "dÃ©croissant"}.`,
    );
  };

  const filteredAndSorted = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (roleFilter !== "ALL" && r.effectiveRole !== roleFilter) return false;
      if (statusFilter === "BLOCKED" && !r.isBlocked) return false;
      if (statusFilter === "ACTIVE" && r.isBlocked) return false;
      if (statusFilter === "UNVERIFIED" && r.hasPersistedAssignment && !r.hasRoleDrift) {
        return false;
      }
      if (!q) return true;
      return (
        r.email.toLowerCase().includes(q) ||
        (r.name?.toLowerCase().includes(q) ?? false) ||
        (r.username?.toLowerCase().includes(q) ?? false)
      );
    });

    const factor = sortDir === "ascending" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortCol) {
        case "account":
          return (
            factor *
            collator.compare(a.name ?? a.email, b.name ?? b.email)
          );
        case "level":
          return factor * (a.roleLevel - b.roleLevel);
        case "assignedAt": {
          const ta = a.assignedAt ? Date.parse(a.assignedAt) : 0;
          const tb = b.assignedAt ? Date.parse(b.assignedAt) : 0;
          return factor * (ta - tb);
        }
        case "lastVerifiedAt": {
          const ta = a.lastVerifiedAt ? Date.parse(a.lastVerifiedAt) : 0;
          const tb = b.lastVerifiedAt ? Date.parse(b.lastVerifiedAt) : 0;
          return factor * (ta - tb);
        }
        case "status": {
          const sa = a.isBlocked ? 1 : 0;
          const sb = b.isBlocked ? 1 : 0;
          return factor * (sa - sb);
        }
      }
    });
  }, [rows, search, roleFilter, statusFilter, sortCol, sortDir]);

  const openAssignModal = (presetUserId?: string, presetRole?: ManagedRole) => {
    setAssignUserId(presetUserId ?? assignableAccounts[0]?.userId ?? "");
    setAssignTargetRole(presetRole ?? "AGENT");
    setAssignReason("");
    setAssignModalOpen(true);
  };

  const submitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignUserId) return;
    const stepUpPin = await requestStepUpPin("Attribuer ou modifier un rÃ´le");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await assignRoleAction({
        targetUserId: assignUserId,
        targetRole: assignTargetRole,
        reason: assignReason || undefined,
        stepUpPin,
      });
      if (res.ok) {
        setFeedback({ type: "success", text: res.message });
        setAssignModalOpen(false);
      } else {
        setFeedback({ type: "error", text: res.error });
      }
    });
  };

  const handleVerify = async (row: RoleAssignmentRowDTO) => {
    const stepUpPin = await requestStepUpPin("Valider l'attribution d'un rÃ´le");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await verifyRoleAssignmentAction({
        targetUserId: row.userId,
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
    if (!blockTarget) return;
    const stepUpPin = await requestStepUpPin("Bloquer l'attribution d'un rÃ´le");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await blockRoleAssignmentAction({
        targetUserId: blockTarget.userId,
        reason: blockReason,
        blockedUntil: blockUntil || null,
        stepUpPin,
      });
      if (res.ok) {
        setFeedback({ type: "success", text: res.message });
        setBlockTarget(null);
        setBlockReason("");
        setBlockUntil("");
      } else {
        setFeedback({ type: "error", text: res.error });
      }
    });
  };

  const submitUnblock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unblockTarget) return;
    const stepUpPin = await requestStepUpPin("DÃ©bloquer l'attribution d'un rÃ´le");
    if (!stepUpPin) return;
    startTransition(async () => {
      const res = await unblockRoleAssignmentAction({
        targetUserId: unblockTarget.userId,
        reason: unblockReason || undefined,
        stepUpPin,
      });
      if (res.ok) {
        setFeedback({ type: "success", text: res.message });
        setUnblockTarget(null);
        setUnblockReason("");
      } else {
        setFeedback({ type: "error", text: res.error });
      }
    });
  };

  return (
    <section aria-labelledby={captionId} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id={captionId} className="text-base font-semibold tracking-tight">
            Attribution, validation et blocage des rÃ´les (2 Ã  6)
          </h2>
          <p className="text-xs text-muted-foreground">
            Comptes impliquÃ©s dans les rÃ´les ADMIN, MANAGER, SUPERVISOR, TEAM_LEADER et AGENT.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSuperAdmin ? (
            <Button
              type="button"
              size="sm"
              onClick={() => openAssignModal()}
              disabled={isPending || assignableAccounts.length === 0}
            >
              <UserPlus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Attribuer un rÃ´le
            </Button>
          ) : (
            <SuperAdminOnlyHint text="Attribution / validation rÃ©servÃ©es au SUPER_ADMIN" />
          )}
        </div>
      </div>

      <ActionFeedbackBanner
        feedback={feedback}
        onDismiss={() => setFeedback(null)}
      />

      {/* Barre de filtres minimaliste */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, pseudo ou e-mailâ€¦"
            aria-label="Rechercher un compte"
            className="h-9 pl-9"
          />
        </div>

        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-full" aria-label="Filtrer par rôle">
            <SelectValue placeholder="Filtrer par rôle" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous les rôles (2 à 6)</SelectItem>
            {MANAGED_ROLES_2_TO_6.map((role) => (
              <SelectItem key={role} value={role}>
                L{ROLE_LEVELS[role]} — {ROLE_META[role].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(value) =>
            setStatusFilter(
              value as "ALL" | "ACTIVE" | "BLOCKED" | "UNVERIFIED",
            )
          }
        >
          <SelectTrigger className="w-full" aria-label="Filtrer par statut">
            <SelectValue placeholder="Filtrer par statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous les statuts ({rows.length})</SelectItem>
            <SelectItem value="ACTIVE">Actifs uniquement</SelectItem>
            <SelectItem value="BLOCKED">Bloqués uniquement</SelectItem>
            <SelectItem value="UNVERIFIED">À valider / dérive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div role="status" className="sr-only">
        {sortStatusText}
      </div>

      <TableRegion labelledBy={captionId}>
        <Table className="min-w-[920px]">
          <TableCaption>
            Tableau d&apos;attribution, validation et blocage des rÃ´les 2 Ã  6
          </TableCaption>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                label="Compte"
                active={sortCol === "account"}
                direction={sortDir}
                onSort={() => handleSort("account", "Compte")}
              />
              <SortableTableHead
                label="RÃ´le"
                active={sortCol === "level"}
                direction={sortDir}
                onSort={() => handleSort("level", "RÃ´le")}
              />
              <SortableTableHead
                label="Attribution"
                active={sortCol === "assignedAt"}
                direction={sortDir}
                onSort={() => handleSort("assignedAt", "Date d'attribution")}
              />
              <SortableTableHead
                label="Validation"
                active={sortCol === "lastVerifiedAt"}
                direction={sortDir}
                onSort={() => handleSort("lastVerifiedAt", "Validation")}
              />
              <SortableTableHead
                label="Blocage"
                active={sortCol === "status"}
                direction={sortDir}
                onSort={() => handleSort("status", "Statut de blocage")}
              />
              <TableHead>DÃ©rogations</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAndSorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  Aucun compte impliquÃ© dans les rÃ´les 2 Ã  6 ne correspond aux filtres.
                </TableCell>
              </TableRow>
            ) : (
              filteredAndSorted.map((row) => {
                const canManageTarget = canManageRole(actor.role, row.effectiveRole);
                const canAssignTarget = canAssignRole(actor.role, row.effectiveRole);

                return (
                  <TableRow key={row.userId}>
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {row.name || row.username || "Sans nom"}
                          </span>
                          <UserStatusBadge status={row.userStatus} />
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {row.email}
                          {row.username ? ` Â· @${row.username}` : ""}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <RoleBadge role={row.effectiveRole} />
                        {row.hasRoleDrift ? (
                          <Badge
                            variant="outline"
                            className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                          >
                            DÃ©rive User: {row.userRole}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5 text-xs">
                        <div>
                          <DateCell iso={row.assignedAt} fallback="Non assignÃ© en table" />
                        </div>
                        <div className="text-muted-foreground">
                          Par : {row.assignedByLabel ?? "SystÃ¨me"}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-1">
                        {row.hasPersistedAssignment && !row.hasRoleDrift ? (
                          <Badge
                            variant="outline"
                            className="border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          >
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            ValidÃ©
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                          >
                            Ã€ valider
                          </Badge>
                        )}
                        <div>
                          <DateCell iso={row.lastVerifiedAt} />
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      {row.isBlocked ? (
                        <div className="space-y-1">
                          <Badge variant="destructive">BloquÃ©</Badge>
                          {row.blockedReason ? (
                            <p className="max-w-52 truncate text-xs text-muted-foreground" title={row.blockedReason}>
                              {row.blockedReason}
                            </p>
                          ) : null}
                          <div className="text-[11px] text-muted-foreground">
                            Depuis <DateCell iso={row.blockedAt} />
                            {row.blockedUntil ? (
                              <>
                                {" "}Â· Jusqu&apos;au <DateCell iso={row.blockedUntil} />
                              </>
                            ) : null}
                          </div>
                        </div>
                      ) : (
                        <Badge variant="outline">AutorisÃ©</Badge>
                      )}
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-xs text-muted-foreground">
                        {row.overridesCount}
                      </span>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {canAssignTarget ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                openAssignModal(
                                  row.userId,
                                  (MANAGED_ROLES_2_TO_6.includes(row.effectiveRole as ManagedRole)
                                    ? row.effectiveRole
                                    : "AGENT") as ManagedRole,
                                )
                              }
                            >
                              Changer
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleVerify(row)}
                              title="Valider et horodater l'attribution"
                            >
                              <CheckCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                              Valider
                            </Button>
                          </>
                        ) : null}

                        {canManageTarget ? (
                          row.isBlocked ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => {
                                setUnblockTarget(row);
                                setUnblockReason("");
                              }}
                            >
                              <Unlock className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                              DÃ©bloquer
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={isPending}
                              onClick={() => {
                                setBlockTarget(row);
                                setBlockReason("");
                                setBlockUntil("");
                              }}
                            >
                              <Ban className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                              Bloquer
                            </Button>
                          )
                        ) : (
                          <span className="text-xs text-muted-foreground">Lecture seule</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableRegion>

      {/* Modale SUPER_ADMIN : Attribuer / modifier un rÃ´le */}
      <Dialog
        open={assignModalOpen}
        onOpenChange={(open) => {
          if (!open) setAssignModalOpen(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Attribuer et valider un rÃ´le</DialogTitle>
            <DialogDescription>
              RÃ©servÃ© au SUPER_ADMIN. L&apos;attribution met Ã  jour User.role et valide RoleAssignment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitAssign} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="assign-user-select">Compte cible</Label>
              <Select
                value={assignUserId}
                onValueChange={setAssignUserId}
                required
              >
                <SelectTrigger id="assign-user-select" className="w-full">
                  <SelectValue placeholder="Sélectionner un compte" />
                </SelectTrigger>
                <SelectContent>
                  {assignableAccounts.map((acc) => (
                    <SelectItem key={acc.userId} value={acc.userId}>
                      {acc.name || acc.email} ({acc.email}) — actuel : {acc.currentRole}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assign-role-select">RÃ´le cible (niveaux 2 Ã  6)</Label>
              <Select
                value={assignTargetRole}
                onValueChange={(value) =>
                  setAssignTargetRole(value as ManagedRole | "USER")
                }
                required
              >
                <SelectTrigger id="assign-role-select" className="w-full">
                  <SelectValue placeholder="Sélectionner un rôle" />
                </SelectTrigger>
                <SelectContent>
                  {MANAGED_ROLES_2_TO_6.map((role) => (
                    <SelectItem key={role} value={role}>
                      L{ROLE_LEVELS[role]} — {ROLE_META[role].label} ({role})
                    </SelectItem>
                  ))}
                  <SelectItem value="USER">
                    L7 — Rétrograder vers Utilisateur (USER)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assign-reason-input">Note d&apos;audit (optionnel)</Label>
              <Input
                id="assign-reason-input"
                value={assignReason}
                onChange={(e) => setAssignReason(e.target.value)}
                placeholder="Ex. Nomination Ã©quipe livraison secteur nord"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                autoFocus
                onClick={() => setAssignModalOpen(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isPending || !assignUserId}>
                {isPending ? "Validationâ€¦" : "Confirmer l'attribution"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modale Bloquer l'attribution d'un compte */}
      <Dialog
        open={Boolean(blockTarget)}
        onOpenChange={(open) => {
          if (!open) setBlockTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bloquer l&apos;attribution de rÃ´le</DialogTitle>
            {blockTarget ? (
              <DialogDescription>
                Compte : {blockTarget.email} ({blockTarget.effectiveRole})
              </DialogDescription>
            ) : null}
          </DialogHeader>
          <form onSubmit={submitBlock} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="block-reason-input">Motif du blocage</Label>
              <Input
                id="block-reason-input"
                required
                minLength={3}
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Ex. Suspension prÃ©ventive suite Ã  anomalie"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="block-until-input">
                BloquÃ© jusqu&apos;au (optionnel, vide = permanent)
              </Label>
              <Input
                id="block-until-input"
                type="datetime-local"
                value={blockUntil}
                onChange={(e) => setBlockUntil(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                autoFocus
                onClick={() => setBlockTarget(null)}
              >
                Annuler
              </Button>
              <Button type="submit" variant="destructive" disabled={isPending}>
                {isPending ? "Blocageâ€¦" : "Confirmer le blocage"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modale DÃ©bloquer l'attribution d'un compte */}
      <Dialog
        open={Boolean(unblockTarget)}
        onOpenChange={(open) => {
          if (!open) setUnblockTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>DÃ©bloquer l&apos;attribution de rÃ´le</DialogTitle>
            {unblockTarget ? (
              <DialogDescription>
                Compte : {unblockTarget.email} ({unblockTarget.effectiveRole})
              </DialogDescription>
            ) : null}
          </DialogHeader>
          <form onSubmit={submitUnblock} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="unblock-reason-input">Note de dÃ©blocage (optionnel)</Label>
              <Input
                id="unblock-reason-input"
                value={unblockReason}
                onChange={(e) => setUnblockReason(e.target.value)}
                placeholder="Ex. VÃ©rification complÃ©tÃ©e"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                autoFocus
                onClick={() => setUnblockTarget(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "DÃ©blocageâ€¦" : "Confirmer le dÃ©blocage"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
