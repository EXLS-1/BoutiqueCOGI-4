/** UI and service types for the AuditLog event journal. */
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_SEVERITY,
  type AuditJsonValue,
  type AuditLogItemDTO,
  type AuditQueryFilters,
  type AuditSeverity,
} from '@/lib/audit/audit.types';

export { AUDIT_ACTIONS, AUDIT_ENTITIES, AUDIT_SEVERITY };
export type { AuditJsonValue, AuditSeverity };

export type AuditLogFilter = Omit<AuditQueryFilters, 'startDate' | 'endDate'> & {
  startDate?: Date;
  endDate?: Date;
};
export type AuditLogRecord = AuditLogItemDTO;

export interface AuditLogQuery {
  filter?: AuditLogFilter;
  page?: number;
  limit?: number;
  orderBy?: 'createdAt' | 'severity';
  orderDirection?: 'asc' | 'desc';
}

export interface AuditLogsPageResult {
  logs: AuditLogRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuditLogStats {
  total: number;
  byAction: Record<string, number>;
  byEntity: Record<string, number>;
  bySeverity: Record<string, number>;
  byDay: Array<{ date: string; count: number }>;
}
