import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../../middleware/authenticate.js";
import { requireRole } from "../../../middleware/require-role.js";
import { validateBody, validateParams, validateQuery } from "../../../middleware/validate.js";
import { parsePagination } from "../../../utils/pagination.js";
import { tenantService } from "./tenant.service.js";
import {
  tenantIdParamSchema,
  listTenantsQuerySchema,
  createTenantSchema,
  updateTenantSchema,
  type ListTenantsQuery,
} from "./tenant.schema.js";

export const tenantRouter = Router();

tenantRouter.use(authenticate, requireRole("SUPER_ADMIN"));

/**
 * @openapi
 * /api/admin/tenants:
 *   get:
 *     summary: List all tenants (paginated)
 *     tags:
 *       - Admin - Tenants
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
 *         name: isActive
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *       - in: query
 *         name: planId
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Paginated list of tenants
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (SUPER_ADMIN only)
 */
tenantRouter.get(
  "/",
  validateQuery(listTenantsQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pagination = parsePagination(req);
      const filters = req.query as unknown as ListTenantsQuery;
      const result = await tenantService.listTenants(pagination, filters);
      res.status(200).json({ status: "success", ...result });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/tenants/{id}:
 *   get:
 *     summary: Get tenant details by ID
 *     tags:
 *       - Admin - Tenants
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
 *         description: Tenant details
 *       404:
 *         description: Tenant not found
 */
tenantRouter.get(
  "/:id",
  validateParams(tenantIdParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenant = await tenantService.getTenantById(req.params.id as string);
      res.status(200).json({ status: "success", data: tenant });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/tenants:
 *   post:
 *     summary: Provision and create a new tenant
 *     tags:
 *       - Admin - Tenants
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
 *               - slug
 *               - planId
 *             properties:
 *               name:
 *                 type: string
 *                 example: Acme Corp
 *               slug:
 *                 type: string
 *                 example: acme
 *               planId:
 *                 type: string
 *                 format: uuid
 *               dbUrl:
 *                 type: string
 *                 description: Optional explicit database URL; falls back to ManualProvisioner env lookup
 *                 example: postgresql://user:pass@localhost:5432/tenant_acme
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Tenant created
 *       400:
 *         description: Validation error or missing DB configuration
 *       409:
 *         description: Tenant slug already exists
 */
tenantRouter.post(
  "/",
  validateBody(createTenantSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenant = await tenantService.createTenant(req.body);
      res.status(201).json({ status: "success", data: tenant });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/tenants/{id}:
 *   patch:
 *     summary: Update tenant plan, name, dbUrl, or active status
 *     tags:
 *       - Admin - Tenants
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
 *               planId:
 *                 type: string
 *                 format: uuid
 *               dbUrl:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Tenant updated
 *       404:
 *         description: Tenant not found
 */
tenantRouter.patch(
  "/:id",
  validateParams(tenantIdParamSchema),
  validateBody(updateTenantSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenant = await tenantService.updateTenant(req.params.id as string, req.body);
      res.status(200).json({ status: "success", data: tenant });
    } catch (error) {
      next(error);
    }
  }
);
