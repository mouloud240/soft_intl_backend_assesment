import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../../middleware/authenticate.js";
import { requireRole } from "../../../middleware/require-role.js";
import { validateBody, validateParams } from "../../../middleware/validate.js";
import { featureService } from "./feature.service.js";
import {
  createFeatureSchema,
  updateFeatureSchema,
  featureIdParamSchema,
} from "./feature.schema.js";

export const featureRouter = Router();

featureRouter.use(authenticate, requireRole("SUPER_ADMIN"));

/**
 * @openapi
 * /api/admin/features:
 *   get:
 *     summary: List all platform features
 *     tags:
 *       - Admin - Features
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of features
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (SUPER_ADMIN only)
 */
featureRouter.get(
  "/",
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const features = await featureService.listFeatures();
      res.status(200).json({ status: "success", data: features });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/features:
 *   post:
 *     summary: Create a new feature flag
 *     tags:
 *       - Admin - Features
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - key
 *               - label
 *             properties:
 *               key:
 *                 type: string
 *                 example: audit_logs
 *               label:
 *                 type: string
 *                 example: Audit Logs
 *               description:
 *                 type: string
 *                 example: Track all tenant mutations
 *     responses:
 *       201:
 *         description: Feature created
 *       400:
 *         description: Validation error
 *       409:
 *         description: Feature key already exists
 */
featureRouter.post(
  "/",
  validateBody(createFeatureSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const feature = await featureService.createFeature(req.body);
      res.status(201).json({ status: "success", data: feature });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/features/{id}:
 *   patch:
 *     summary: Update a feature flag
 *     tags:
 *       - Admin - Features
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               label:
 *                 type: string
 *               description:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Feature updated
 *       404:
 *         description: Feature not found
 */
featureRouter.patch(
  "/:id",
  validateParams(featureIdParamSchema),
  validateBody(updateFeatureSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const feature = await featureService.updateFeature(req.params.id as string, req.body);
      res.status(200).json({ status: "success", data: feature });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/features/{id}:
 *   delete:
 *     summary: Delete a feature flag
 *     tags:
 *       - Admin - Features
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Feature deleted
 *       404:
 *         description: Feature not found
 */
featureRouter.delete(
  "/:id",
  validateParams(featureIdParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await featureService.deleteFeature(req.params.id as string);
      res.status(200).json({ status: "success", message: result.message });
    } catch (error) {
      next(error);
    }
  }
);
