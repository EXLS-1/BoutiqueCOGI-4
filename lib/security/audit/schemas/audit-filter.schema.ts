import { z } from "zod";
import { AUDIT_SEVERITIES, AUDIT_STATUSES, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "../../../audit/audit.constants";

const optionalDate = z
  .union([z.date(), z.string().min(4).transform((v) => new Date(v))])
  .refine((d) => !Number.isNaN(d.getTime()), "Date invalide")
  .optional();

export const auditFilterSchema = z
  .object({
    userId: z.string().trim().max(120).optional(),
    actorId: z.string().trim().max(120).optional(),
    action: z.string().trim().max(120).optional(),
    entity: z.string().trim().max(60).optional(),
    entityId: z.string().trim().max(120).optional(),
    actorName: z.string().trim().max(255).optional(),
    actorEmail: z.string().trim().max(255).optional(),
    ipAddress: z.string().trim().max(45).optional(),
    traceId: z.string().trim().max(120).optional(),
    correlationId: z.string().trim().max(120).optional(),
    severity: z.enum(AUDIT_SEVERITIES).optional(),
    status: z.enum(AUDIT_STATUSES).optional(),
    success: z.boolean().optional(),
    actorType: z.string().trim().max(40).optional(),
    domain: z.string().trim().max(60).optional(),
    startDate: optionalDate,
    endDate: optionalDate,
    search: z.string().trim().max(200).optional(),
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    sortBy: z.enum(["createdAt", "severity", "sequence"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .superRefine((val, ctx) => {
    if (val.startDate && val.endDate && val.startDate > val.endDate) {
      ctx.addIssue({ code: "custom", message: "La date de début doit précéder la date de fin.", path: ["endDate"] });
    }
  });

export const auditExportSchema = z.object({
  format: z.enum(["csv", "json"]).default("csv"),
  filters: auditFilterSchema.optional(),
  maxRows: z.coerce.number().int().min(1).max(25_000).default(10_000),
});

export type ParsedAuditFilters = z.infer<typeof auditFilterSchema>;
export type AuditExportInput = z.infer<typeof auditExportSchema>;
