import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { resolveTenantDb } from "../../middleware/resolve-tenant-db.js";
import { requireFeature } from "../../middleware/require-feature.js";
import { analyticsService } from "./analytics.service.js";

export const analyticsRouter = Router();

analyticsRouter.use(authenticate, resolveTenantDb, requireFeature("ANALYTICS"));

/**
 * @openapi
 * /api/analytics/overview:
 *   get:
 *     summary: Get tenant analytics overview (requires ANALYTICS feature)
 *     tags:
 *       - Tenant - Analytics
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Tenant analytics overview
 *       403:
 *         description: Feature ANALYTICS not enabled on plan
 */
analyticsRouter.get(
  "/overview",
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const overview = await analyticsService.getOverview();
      res.status(200).json({ status: "success", data: overview });
    } catch (error) {
      next(error);
    }
  }
);
