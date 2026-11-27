import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { resolveTenantDb } from "../../middleware/resolve-tenant-db.js";
import { requireFeature } from "../../middleware/require-feature.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { parsePagination } from "../../utils/pagination.js";
import { projectService } from "./project.service.js";
import {
  projectIdParamSchema,
  listProjectsQuerySchema,
  createProjectSchema,
  updateProjectSchema,
  type ListProjectsQuery,
} from "./project.schema.js";

export const projectRouter = Router();

projectRouter.use(authenticate, resolveTenantDb, requireFeature("PROJECTS"));

/**
 * @openapi
 * /api/projects:
 *   get:
 *     summary: List tenant projects (paginated, requires PROJECTS feature)
 *     tags:
 *       - Tenant - Projects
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
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ACTIVE, ARCHIVED]
 *     responses:
 *       200:
 *         description: Paginated list of projects
 *       403:
 *         description: Feature PROJECTS not enabled on plan
 */
projectRouter.get(
  "/",
  validateQuery(listProjectsQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pagination = parsePagination(req);
      const filters = req.query as unknown as ListProjectsQuery;
      const result = await projectService.listProjects(pagination, filters);
      res.status(200).json({ status: "success", ...result });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects/{projectId}:
 *   get:
 *     summary: Get project by ID (requires PROJECTS feature)
 *     tags:
 *       - Tenant - Projects
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Project details
 *       404:
 *         description: Project not found
 */
projectRouter.get(
  "/:projectId",
  validateParams(projectIdParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.getProjectById(req.params.projectId as string);
      res.status(200).json({ status: "success", data: project });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects:
 *   post:
 *     summary: Create a new project (requires PROJECTS feature)
 *     tags:
 *       - Tenant - Projects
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
 *                 example: Q4 Platform Launch
 *               description:
 *                 type: string
 *                 example: Core infrastructure rollout
 *     responses:
 *       201:
 *         description: Project created
 *       403:
 *         description: Feature PROJECTS not enabled on plan
 */
projectRouter.post(
  "/",
  validateBody(createProjectSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.createProject(req.user!.id, req.body);
      res.status(201).json({ status: "success", data: project });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects/{projectId}:
 *   patch:
 *     summary: Update a project (requires PROJECTS feature)
 *     tags:
 *       - Tenant - Projects
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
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
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, ARCHIVED]
 *     responses:
 *       200:
 *         description: Project updated
 *       404:
 *         description: Project not found
 */
projectRouter.patch(
  "/:projectId",
  validateParams(projectIdParamSchema),
  validateBody(updateProjectSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.updateProject(
        req.user!.id,
        req.params.projectId as string,
        req.body
      );
      res.status(200).json({ status: "success", data: project });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects/{projectId}:
 *   delete:
 *     summary: Archive a project (requires PROJECTS feature)
 *     tags:
 *       - Tenant - Projects
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Project archived
 *       404:
 *         description: Project not found
 */
projectRouter.delete(
  "/:projectId",
  validateParams(projectIdParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.archiveProject(
        req.user!.id,
        req.params.projectId as string
      );
      res.status(200).json({ status: "success", data: project });
    } catch (error) {
      next(error);
    }
  }
);
