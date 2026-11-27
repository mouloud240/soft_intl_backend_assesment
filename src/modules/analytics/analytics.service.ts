import { tenantCtx } from "../../lib/tenant-context.js";

export class AnalyticsService {
  async getOverview() {
    const { tenantPrisma } = tenantCtx();

    const [totalProjects, totalTasks, totalMembers, tasksByStatus, tasksByPriority] =
      await Promise.all([
        tenantPrisma.project.count(),
        tenantPrisma.task.count(),
        tenantPrisma.member.count({ where: { isActive: true } }),
        tenantPrisma.task.groupBy({
          by: ["status"],
          _count: { _all: true },
        }),
        tenantPrisma.task.groupBy({
          by: ["priority"],
          _count: { _all: true },
        }),
      ]);

    return {
      totalProjects,
      totalTasks,
      totalMembers,
      tasksByStatus: tasksByStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      tasksByPriority: tasksByPriority.map((row) => ({
        priority: row.priority,
        count: row._count._all,
      })),
    };
  }
}

export const analyticsService = new AnalyticsService();
