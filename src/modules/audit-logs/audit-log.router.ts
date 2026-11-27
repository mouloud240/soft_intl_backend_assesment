import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { resolveTenantDb } from "../../middleware/resolve-tenant-db.js";
import { requireFeature } from "../../middleware/require-feature.js";
import { validateQuery } from "../../middleware/validate.js";
import { parsePagination } from "../../utils/pagination.js";
import { auditLogService } from "./audit-log.service.js";
import { listAuditLogsQuerySchema, type ListAuditLogsQuery } from "./audit-log.schema.js";

export const auditLogRouter = Router();

auditLogRouter.use(authenticate, resolveTenantDb, requireFeature("AUDIT_LOGS"));

/**
 * @openapi
 * /api/audit-logs:
 *   get:
 *     summary: List tenant audit logs (paginated & filterable, requires AUDIT_LOGS feature)
 *     tags:
 *       - Tenant - Audit Logs
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: entityType
 *         schema:
 *           type: string
 *           example: Project
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *           enum: [CREATE, UPDATE, DELETE]
 *       - in: query
 *         name: memberId
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Paginated list of audit logs
 *       403:
 *         description: Feature AUDIT_LOGS not enabled on plan
 */
auditLogRouter.get(
  "/",
  validateQuery(listAuditLogsQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pagination = parsePagination(req);
      const filters = req.query as unknown as ListAuditLogsQuery;
      const result = await auditLogService.listAuditLogs(pagination, filters);
      res.status(200).json({ status: "success", ...result });
    } catch (error) {
      next(error);
    }
  }
);
