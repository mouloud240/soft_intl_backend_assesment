import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../../middleware/authenticate.js";
import { requireRole } from "../../../middleware/require-role.js";
import { validateBody, validateParams, validateQuery } from "../../../middleware/validate.js";
import { parsePagination } from "../../../utils/pagination.js";
import { adminUserService } from "./user.service.js";
import {
  userIdParamSchema,
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  type ListUsersQuery,
} from "./user.schema.js";

export const adminUserRouter = Router();

adminUserRouter.use(authenticate, requireRole("SUPER_ADMIN"));

/**
 * @openapi
 * /api/admin/users:
 *   get:
 *     summary: List all users across tenants (paginated & filterable)
 *     tags:
 *       - Admin - Users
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
 *         name: tenantId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [SUPER_ADMIN, TENANT_ADMIN, TENANT_USER]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *     responses:
 *       200:
 *         description: Paginated list of users
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (SUPER_ADMIN only)
 */
adminUserRouter.get(
  "/",
  validateQuery(listUsersQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pagination = parsePagination(req);
      const filters = req.query as unknown as ListUsersQuery;
      const result = await adminUserService.listUsers(pagination, filters);
      res.status(200).json({ status: "success", ...result });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/users:
 *   post:
 *     summary: Create a new user and optionally assign to a tenant
 *     tags:
 *       - Admin - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - firstName
 *               - lastName
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [SUPER_ADMIN, TENANT_ADMIN, TENANT_USER]
 *                 default: TENANT_USER
 *               tenantId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *               isActive:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: User created
 *       400:
 *         description: Validation error or invalid tenantId
 *       409:
 *         description: Email already exists
 */
adminUserRouter.post(
  "/",
  validateBody(createUserSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await adminUserService.createUser(req.body);
      res.status(201).json({ status: "success", data: user });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/admin/users/{userId}:
 *   patch:
 *     summary: Update a user's role, tenant assignment, or active status
 *     tags:
 *       - Admin - Users
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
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
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [SUPER_ADMIN, TENANT_ADMIN, TENANT_USER]
 *               tenantId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User updated
 *       400:
 *         description: Invalid role/tenantId combination
 *       404:
 *         description: User not found
 */
adminUserRouter.patch(
  "/:userId",
  validateParams(userIdParamSchema),
  validateBody(updateUserSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await adminUserService.updateUser(req.params.userId as string, req.body);
      res.status(200).json({ status: "success", data: user });
    } catch (error) {
      next(error);
    }
  }
);
