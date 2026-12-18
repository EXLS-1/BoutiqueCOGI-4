// components/auditlog/audit-log-details.tsx
// ============================================
// MODAL DE DÉTAILS D'UN LOG
// ============================================
"use client";

import {
  Dialog,
  DialogContent,
  
  DialogTitle,
} from "@radix-ui/react-dialog";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { AuditLogRecord } from "@/lib/audit/auditlog-types";

interface AuditLogDetailsProps {
  log: AuditLogRecord;
  onClose: () => void;
}

export function AuditLogDetails({ log, onClose }: AuditLogDetailsProps) {
  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-cyan-100 text-cyan-500">
        <DialogTitle className="flex items-center gap-2">
            Détails du Log d&apos;Audit
            <Badge variant="outline">{log.severity ?? "INFO"}</Badge>
          </DialogTitle>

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
              <label className="text-sm font-medium text-slate-500">Utilisateur</label>
              <p className="text-cyan-400">
                {log.userId || log.actorId || "Système"}
              </p>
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
                <dd className="break-words">{log.userAgent || "N/A"}</dd>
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
