import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { resolveTenantDb } from "../../middleware/resolve-tenant-db.js";
import { requireFeature } from "../../middleware/require-feature.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { parsePagination } from "../../utils/pagination.js";
import { taskService } from "./task.service.js";
import {
  projectTasksParamSchema,
  taskParamSchema,
  listTasksQuerySchema,
  createTaskSchema,
  updateTaskSchema,
  type ListTasksQuery,
} from "./task.schema.js";

export const taskRouter = Router({ mergeParams: true });

taskRouter.use(authenticate, resolveTenantDb, requireFeature("TASKS"));

/**
 * @openapi
 * /api/projects/{projectId}/tasks:
 *   get:
 *     summary: List tasks for a project (paginated & filterable, requires TASKS feature)
 *     tags:
 *       - Tenant - Tasks
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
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
 *           enum: [TODO, IN_PROGRESS, DONE]
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           enum: [LOW, MEDIUM, HIGH]
 *       - in: query
 *         name: assigneeId
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Paginated list of tasks
 *       403:
 *         description: Feature TASKS not enabled on plan
 *       404:
 *         description: Project not found
 */
taskRouter.get(
  "/",
  validateParams(projectTasksParamSchema),
  validateQuery(listTasksQuerySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pagination = parsePagination(req);
      const filters = req.query as unknown as ListTasksQuery;
      const result = await taskService.listTasks(
        req.params.projectId as string,
        pagination,
        filters
      );
      res.status(200).json({ status: "success", ...result });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects/{projectId}/tasks/{taskId}:
 *   get:
 *     summary: Get task details by ID (requires TASKS feature)
 *     tags:
 *       - Tenant - Tasks
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Task details
 *       404:
 *         description: Project or task not found
 */
taskRouter.get(
  "/:taskId",
  validateParams(taskParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.getTaskById(
        req.params.projectId as string,
        req.params.taskId as string
      );
      res.status(200).json({ status: "success", data: task });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects/{projectId}/tasks:
 *   post:
 *     summary: Create a task under a project (requires TASKS feature)
 *     tags:
 *       - Tenant - Tasks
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
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 example: Set up CI pipeline
 *               description:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [TODO, IN_PROGRESS, DONE]
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH]
 *               assigneeId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *               dueDate:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *     responses:
 *       201:
 *         description: Task created
 *       404:
 *         description: Project not found
 */
taskRouter.post(
  "/",
  validateParams(projectTasksParamSchema),
  validateBody(createTaskSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.createTask(
        req.user!.id,
        req.params.projectId as string,
        req.body
      );
      res.status(201).json({ status: "success", data: task });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects/{projectId}/tasks/{taskId}:
 *   patch:
 *     summary: Update a task (requires TASKS feature)
 *     tags:
 *       - Tenant - Tasks
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: taskId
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
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *                 nullable: true
 *               status:
 *                 type: string
 *                 enum: [TODO, IN_PROGRESS, DONE]
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH]
 *               assigneeId:
 *                 type: string
 *                 format: uuid
 *                 nullable: true
 *               dueDate:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Task updated
 *       404:
 *         description: Project or task not found
 */
taskRouter.patch(
  "/:taskId",
  validateParams(taskParamSchema),
  validateBody(updateTaskSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.updateTask(
        req.user!.id,
        req.params.projectId as string,
        req.params.taskId as string,
        req.body
      );
      res.status(200).json({ status: "success", data: task });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /api/projects/{projectId}/tasks/{taskId}:
 *   delete:
 *     summary: Delete a task (requires TASKS feature)
 *     tags:
 *       - Tenant - Tasks
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: taskId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Task deleted
 *       404:
 *         description: Project or task not found
 */
taskRouter.delete(
  "/:taskId",
  validateParams(taskParamSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await taskService.deleteTask(
        req.user!.id,
        req.params.projectId as string,
        req.params.taskId as string
      );
      res.status(200).json({ status: "success", message: result.message });
    } catch (error) {
      next(error);
    }
  }
);
