// components/auditlog/audit-log-details.tsx
// ============================================
// MODAL DE DÉTAILS D'UN LOG
// ============================================
"use client";

import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@radix-ui/react-dialog";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { AuditLogRecord } from "@/lib/audit/auditlog-types";
import { X } from "lucide-react";

interface AuditLogDetailsProps {
  log: AuditLogRecord;
  onClose: () => void;
}

export function AuditLogDetails({ log, onClose }: AuditLogDetailsProps) {
  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-cyan-100 text-cyan-500">
        <DialogTitle asChild>
          <h1 className="flex items-center gap-2">
            Entrée du journal AuditLog
            <Badge variant="outline">{log.severity ?? "INFO"}</Badge>
          </h1>
        </DialogTitle>
        <DialogDescription className="sr-only">
          Événement technique horodaté; cette entrée n&apos;est pas une mission d&apos;audit.
        </DialogDescription>
        <DialogClose
          aria-label="Fermer les détails de l&apos;entrée AuditLog"
          className="absolute right-4 top-4 rounded-sm p-2 text-slate-600 hover:bg-cyan-50 focus-visible:outline focus-visible:outline-offset-2"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </DialogClose>

        <div className="space-y-6">
          {/* Informations générales */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-500">Date</label>
              <p className="text-cyan-400">
                {format(new Date(log.createdAt), "dd/MM/yyyy HH:mm:ss", { locale: fr })}
              </p>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-500">Acteur au moment de l&apos;action</label>
              <p className="text-cyan-400">
                {log.actorName || log.actorEmail || log.actorId || "Système"}
              </p>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-500">Compte concerné</label>
              <p className="text-cyan-400">{log.userId || "Aucun compte utilisateur"}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-500">Action</label>
              <p className="text-cyan-400">{log.action}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-500">Entité</label>
              <p className="text-cyan-400">
                {log.entity || "N/A"}
                {log.entityId && ` (${log.entityId})`}
              </p>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-500">Statut</label>
              <p className="text-cyan-400">{log.status || "N/A"}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-500">Durée</label>
              <p className="text-cyan-400">{log.duration ? `${log.duration}ms` : "N/A"}</p>
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-500">Traçabilité</h3>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Identifiant d&apos;événement</dt>
                <dd className="break-all font-mono">{log.id}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Flux / séquence</dt>
                <dd className="break-all font-mono">{log.streamId} / {log.sequence ?? "N/A"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Hash de l&apos;événement</dt>
                <dd className="break-all font-mono">{log.hash || "Non calculé"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Événement précédent</dt>
                <dd className="break-all font-mono">{log.previousHash || "Aucun"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Trace / corrélation</dt>
                <dd className="break-all font-mono">{log.traceId || log.correlationId || "N/A"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Requête</dt>
                <dd className="wrap-break-word">{log.requestMethod || ""} {log.requestPath || "N/A"}</dd>
              </div>
            </dl>
          </div>

          {/* Détails techniques */}
          <div className="border-t pt-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-500">Informations techniques</h3>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Adresse IP</dt>
                <dd className="font-mono">{log.ipAddress || "N/A"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Niveau de rôle</dt>
                <dd>{log.roleLevel ?? "N/A"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Navigateur / appareil</dt>
                <dd className="wrap-break-word">{log.userAgent || "N/A"}</dd>
              </div>
            </dl>
          </div>

          {/* Erreur */}
          {log.error && (
            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold text-red-600 mb-2">Erreur</h3>
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded">{log.error}</p>
            </div>
          )}

          {/* Détails */}
          {log.details && (
            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold text-cyan-400 mb-2">Détails</h3>
              <p className="text-sm text-slate-700">{log.details}</p>
            </div>
          )}

          {/* Changements */}
          {(log.oldValue != null || log.newValue != null) && (
            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold text-cyan-400 mb-2">Changements</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-cyan-400">Ancienne valeur</label>
                  <pre className="mt-1 p-3 bg-cyan-50 rounded text-xs overflow-x-auto">
                    {JSON.stringify(log.oldValue, null, 2)}
                  </pre>
                </div>
                <div>
                  <label className="text-xs font-medium text-cyan-400">Nouvelle valeur</label>
                  <pre className="mt-1 p-3 bg-cyan-50 rounded text-xs overflow-x-auto">
                    {JSON.stringify(log.newValue, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* Métadonnées */}
          {log.metadata != null && (
            <div className="border-t pt-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-2">Métadonnées</h3>
              <pre className="p-3 bg-slate-50 rounded text-xs overflow-x-auto">
                {JSON.stringify(log.metadata, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
