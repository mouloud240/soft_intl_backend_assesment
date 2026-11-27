import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../../middleware/authenticate.js";
import { requireRole } from "../../../middleware/require-role.js";
import { validateBody, validateParams } from "../../../middleware/validate.js";
import { planService } from "./plan.service.js";
import {
  createPlanSchema,
  updatePlanSchema,
  setPlanFeaturesSchema,
  planIdParamSchema,
  planFeatureParamSchema,
} from "./plan.schema.js";

export const planRouter = Router();

planRouter.use(authenticate, requireRole("SUPER_ADMIN"));

/**
 * @openapi
 * /api/admin/plans:
 *   get:
 *     summary: List all subscription plans with their feature matrix
 *     tags:
 *       - Admin - Plans
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of plans
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (SUPER_ADMIN only)
 */
planRouter.get(
  "/",
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plans = await planService.listPlans();
      res.status(200).json({ status: "success", data: plans });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/plans/{id}:
 *   get:
 *     summary: Get a subscription plan by ID
 *     tags:
 *       - Admin - Plans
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
 *         description: Plan details
 *       404:
 *         description: Plan not found
 */
planRouter.get(
  "/:id",
  validateParams(planIdParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plan = await planService.getPlanById(req.params.id as string);
      res.status(200).json({ status: "success", data: plan });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/plans:
 *   post:
 *     summary: Create a new subscription plan
 *     tags:
 *       - Admin - Plans
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *                 example: Pro
 *               description:
 *                 type: string
 *                 example: Full feature access for growing teams
 *               price:
 *                 type: number
 *                 example: 49.99
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Plan created
 *       409:
 *         description: Plan name already exists
 */
planRouter.post(
  "/",
  validateBody(createPlanSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plan = await planService.createPlan(req.body);
      res.status(201).json({ status: "success", data: plan });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/plans/{id}:
 *   patch:
 *     summary: Update a subscription plan
 *     tags:
 *       - Admin - Plans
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
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *                 nullable: true
 *               price:
 *                 type: number
 *                 nullable: true
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Plan updated
 *       404:
 *         description: Plan not found
 */
planRouter.patch(
  "/:id",
  validateParams(planIdParamSchema),
  validateBody(updatePlanSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plan = await planService.updatePlan(req.params.id as string, req.body);
      res.status(200).json({ status: "success", data: plan });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/plans/{planId}/features:
 *   put:
 *     summary: Set feature toggles for a subscription plan
 *     tags:
 *       - Admin - Plans
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: planId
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
 *             required:
 *               - features
 *             properties:
 *               features:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - featureId
 *                     - enabled
 *                   properties:
 *                     featureId:
 *                       type: string
 *                       format: uuid
 *                     enabled:
 *                       type: boolean
 *     responses:
 *       200:
 *         description: Plan features updated
 *       400:
 *         description: Invalid feature IDs
 *       404:
 *         description: Plan not found
 */
planRouter.put(
  "/:planId/features",
  validateParams(planFeatureParamSchema),
  validateBody(setPlanFeaturesSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plan = await planService.setPlanFeatures(req.params.planId as string, req.body);
      res.status(200).json({ status: "success", data: plan });
    } catch (error) {
      next(error);
    }
  }
);
