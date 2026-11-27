import { z } from "zod";

export const auditActionEnum = z.enum(["CREATE", "UPDATE", "DELETE"]);

export const listAuditLogsQuerySchema = z.object({
  entityType: z.string().min(1).optional(),
  action: auditActionEnum.optional(),
  memberId: z.string().uuid("Invalid member ID").optional(),
});

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
