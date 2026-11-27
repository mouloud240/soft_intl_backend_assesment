import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { swaggerSpec } from "./config/swagger.js";
import { errorHandler } from "./middleware/error-handler.js";
import { authRouter } from "./modules/auth/auth.router.js";
import { featureRouter } from "./modules/admin/features/feature.router.js";
import { planRouter } from "./modules/admin/plans/plan.router.js";
import { tenantRouter } from "./modules/admin/tenants/tenant.router.js";
import { adminUserRouter } from "./modules/admin/users/user.router.js";
import { memberRouter } from "./modules/members/member.router.js";
import { projectRouter } from "./modules/projects/project.router.js";
import { taskRouter } from "./modules/tasks/task.router.js";
import { auditLogRouter } from "./modules/audit-logs/audit-log.router.js";
import { analyticsRouter } from "./modules/analytics/analytics.router.js";

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN === "*" ? "*" : env.CORS_ORIGIN.split(","),
    credentials: true,
  })
);
app.use(express.json());
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

/**
 * @openapi
 * /health:
 *   get:
 *     summary: System health check
 *     tags:
 *       - System
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 env:
 *                   type: string
 *                   example: development
 */
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    env: env.NODE_ENV,
  });
});

// Swagger Documentation endpoints
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get("/api/docs.json", (_req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// API routes
app.use("/api/auth", authRouter);
app.use("/api/admin/features", featureRouter);
app.use("/api/admin/plans", planRouter);
app.use("/api/admin/tenants", tenantRouter);
app.use("/api/admin/users", adminUserRouter);
app.use("/api/members", memberRouter);
app.use("/api/projects/:projectId/tasks", taskRouter);
app.use("/api/projects", projectRouter);
app.use("/api/audit-logs", auditLogRouter);
app.use("/api/analytics", analyticsRouter);

// Centralized error handling
app.use(errorHandler);
