import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { resolveTenantDb } from "../../middleware/resolve-tenant-db.js";
import { requireRole } from "../../middleware/require-role.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { parsePagination } from "../../utils/pagination.js";
import { memberService } from "./member.service.js";
import {
  memberIdParamSchema,
  listMembersQuerySchema,
  createMemberSchema,
  updateMemberSchema,
  type ListMembersQuery,
} from "./member.schema.js";

export const memberRouter = Router();

memberRouter.use(authenticate, resolveTenantDb);

/**
 * @openapi
 * /api/members:
 *   get:
 *     summary: List tenant members (paginated)
 *     tags:
 *       - Tenant - Members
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
 *         name: role
 *         schema:
 *           type: string
 *           enum: [ADMIN, USER]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: string
 *           enum: ["true", "false"]
 *     responses:
 *       200:
 *         description: Paginated list of tenant members
 *       401:
 *         description: Unauthorized
 */
memberRouter.get(
  "/",
  validateQuery(listMembersQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pagination = parsePagination(req);
      const filters = req.query as unknown as ListMembersQuery;
      const result = await memberService.listMembers(pagination, filters);
      res.status(200).json({ status: "success", ...result });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/members/{memberId}:
 *   get:
 *     summary: Get tenant member by ID
 *     tags:
 *       - Tenant - Members
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: memberId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Member details
 *       404:
 *         description: Member not found
 */
memberRouter.get(
  "/:memberId",
  validateParams(memberIdParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const member = await memberService.getMemberById(req.params.memberId as string);
      res.status(200).json({ status: "success", data: member });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/members:
 *   post:
 *     summary: Create a tenant member profile (TENANT_ADMIN only)
 *     tags:
 *       - Tenant - Members
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - displayName
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *               displayName:
 *                 type: string
 *                 example: Alice Smith
 *               role:
 *                 type: string
 *                 enum: [ADMIN, USER]
 *                 default: USER
 *               isActive:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Member created
 *       403:
 *         description: Forbidden (TENANT_ADMIN only)
 *       409:
 *         description: Member already exists for this user
 */
memberRouter.post(
  "/",
  requireRole("TENANT_ADMIN"),
  validateBody(createMemberSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const member = await memberService.createMember(req.body);
      res.status(201).json({ status: "success", data: member });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/members/{memberId}:
 *   patch:
 *     summary: Update a tenant member (TENANT_ADMIN only)
 *     tags:
 *       - Tenant - Members
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: memberId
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
 *               displayName:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [ADMIN, USER]
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Member updated
 *       403:
 *         description: Forbidden (TENANT_ADMIN only)
 *       404:
 *         description: Member not found
 */
memberRouter.patch(
  "/:memberId",
  requireRole("TENANT_ADMIN"),
  validateParams(memberIdParamSchema),
  validateBody(updateMemberSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const member = await memberService.updateMember(req.params.memberId as string, req.body);
      res.status(200).json({ status: "success", data: member });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/members/{memberId}:
 *   delete:
 *     summary: Deactivate a tenant member (TENANT_ADMIN only)
 *     tags:
 *       - Tenant - Members
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: memberId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Member deactivated
 *       403:
 *         description: Forbidden (TENANT_ADMIN only)
 *       404:
 *         description: Member not found
 */
memberRouter.delete(
  "/:memberId",
  requireRole("TENANT_ADMIN"),
  validateParams(memberIdParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const member = await memberService.deactivateMember(req.params.memberId as string);
      res.status(200).json({ status: "success", data: member });
    } catch (error) {
      next(error);
    }
  }
);
