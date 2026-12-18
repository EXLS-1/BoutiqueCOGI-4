// components/auditlog/audit-log-table.tsx
// ============================================
// TABLE DES LOGS D'AUDIT
// ============================================
"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { AUDIT_SEVERITY } from "@/lib/audit/auditlog-types";
import type { AuditLogRecord } from "@/lib/audit/auditlog-types";

interface AuditLogTableProps {
  logs: AuditLogRecord[];
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onViewDetails?: (log: AuditLogRecord) => void;
}

function getSeverityVariant(severity: string): "default" | "secondary" | "destructive" | "outline" {
  switch (severity) {
    case AUDIT_SEVERITY.CRITICAL:
      return "destructive";
    case AUDIT_SEVERITY.ERROR:
      return "destructive";
    case AUDIT_SEVERITY.WARNING:
      return "secondary";
    default:
      return "outline";
  }
}

export function AuditLogTable({ logs, page, totalPages, onPageChange, onViewDetails }: AuditLogTableProps) {
  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <div className="rounded-xl border border-cyan-400 bg-cyan-50 shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-cyan-100 text-cyan-500">
            <TableRow>
              <TableHead className="w-[180px]">Date</TableHead>
              <TableHead>Utilisateur</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entité</TableHead>
              <TableHead>Sévérité</TableHead>

              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-cyan-400">
                  Aucun journal d&apos;audit trouvé.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log.id} className="hover:bg-cyan-100 transition-colors">
                  <TableCell className="text-cyan-400 text-sm">
                    {format(new Date(log.createdAt), "dd/MM/yyyy HH:mm", { locale: fr })}
                  </TableCell>
                  <TableCell className="font-medium text-cyan-400">
                    {log.userId || log.actorId || "Système"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-cyan-400">
                    {log.entity || "N/A"}
                  </TableCell>
                  <TableCell className="text-cyan-400">
                    <Badge variant={getSeverityVariant(log.severity ?? "INFO")} className="bg-blue-50 text-blue-700 border-blue-200">
                      {log.severity ?? "INFO"}
                    </Badge>
                  </TableCell>

                  <TableCell>
                    {onViewDetails && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Afficher les détails du journal"
                        onClick={() => onViewDetails(log)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-cyan-400">
            Page {page} sur {totalPages}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Précédent
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
            >
              Suivant
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
