import type { Prisma } from "../../../prisma-tenant/tenant-client-types/client.js";
import { tenantCtx } from "../../lib/tenant-context.js";
import { formatPaginatedResponse, type PaginationParams } from "../../utils/pagination.js";
import type { ListAuditLogsQuery } from "./audit-log.schema.js";

export type AuditActionType = "CREATE" | "UPDATE" | "DELETE";

export async function logAction(
  action: AuditActionType,
  entityType: string,
  entityId: string,
  memberId: string,
  changes?: Record<string, unknown>
) {
  const { tenantPrisma } = tenantCtx();
  return tenantPrisma.auditLog.create({
    data: {
      action,
      entityType,
      entityId,
      memberId,
      changes: (changes ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export class AuditLogService {
  async listAuditLogs(pagination: PaginationParams, filters: ListAuditLogsQuery) {
    const { tenantPrisma } = tenantCtx();
    const where: {
      entityType?: string;
      action?: AuditActionType;
      memberId?: string;
    } = {};

    if (filters.entityType) {
      where.entityType = filters.entityType;
    }
    if (filters.action) {
      where.action = filters.action;
    }
    if (filters.memberId) {
      where.memberId = filters.memberId;
    }

    const [logs, total] = await Promise.all([
      tenantPrisma.auditLog.findMany({
        where,
        include: {
          member: {
            select: {
              id: true,
              displayName: true,
              role: true,
            },
          },
        },
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
      }),
      tenantPrisma.auditLog.count({ where }),
    ]);

    return formatPaginatedResponse(logs, total, pagination);
  }
}

export const auditLogService = new AuditLogService();
