import { tenantCtx } from "../../lib/tenant-context.js";
import { ApiError } from "../../utils/api-error.js";
import { formatPaginatedResponse, type PaginationParams } from "../../utils/pagination.js";
import { resolveActorMember } from "../members/member.service.js";
import { logAction } from "../audit-logs/audit-log.service.js";
import type {
  CreateTaskInput,
  UpdateTaskInput,
  ListTasksQuery,
} from "./task.schema.js";

const taskInclude = {
  assignee: {
    select: {
      id: true,
      displayName: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      displayName: true,
    },
  },
} as const;

export class TaskService {
  private async ensureProjectExists(projectId: string) {
    const { tenantPrisma } = tenantCtx();
    const project = await tenantPrisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      throw ApiError.notFound("Project not found");
    }
  }

  private async ensureAssigneeExists(assigneeId: string) {
    const { tenantPrisma } = tenantCtx();
    const member = await tenantPrisma.member.findUnique({
      where: { id: assigneeId },
      select: { id: true, isActive: true },
    });
    if (!member || !member.isActive) {
      throw ApiError.badRequest("Assignee member does not exist or is inactive");
    }
  }

  async listTasks(projectId: string, pagination: PaginationParams, filters: ListTasksQuery) {
    await this.ensureProjectExists(projectId);
    const { tenantPrisma } = tenantCtx();

    const where: {
      projectId: string;
      status?: "TODO" | "IN_PROGRESS" | "DONE";
      assigneeId?: string;
      priority?: "LOW" | "MEDIUM" | "HIGH";
    } = { projectId };

    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.assigneeId) {
      where.assigneeId = filters.assigneeId;
    }
    if (filters.priority) {
      where.priority = filters.priority;
    }

    const [tasks, total] = await Promise.all([
      tenantPrisma.task.findMany({
        where,
        include: taskInclude,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
      }),
      tenantPrisma.task.count({ where }),
    ]);

    return formatPaginatedResponse(tasks, total, pagination);
  }

  async getTaskById(projectId: string, taskId: string) {
    await this.ensureProjectExists(projectId);
    const { tenantPrisma } = tenantCtx();

    const task = await tenantPrisma.task.findFirst({
      where: { id: taskId, projectId },
      include: taskInclude,
    });

    if (!task) {
      throw ApiError.notFound("Task not found");
    }

    return task;
  }

  async createTask(userId: string, projectId: string, input: CreateTaskInput) {
    await this.ensureProjectExists(projectId);
    const { tenantPrisma } = tenantCtx();
    const member = await resolveActorMember(userId);

    if (input.assigneeId) {
      await this.ensureAssigneeExists(input.assigneeId);
    }

    const task = await tenantPrisma.task.create({
      data: {
        title: input.title,
        description: input.description,
        status: input.status ?? "TODO",
        priority: input.priority ?? "MEDIUM",
        projectId,
        assigneeId: input.assigneeId ?? null,
        createdById: member.id,
        dueDate: input.dueDate ?? null,
      },
      include: taskInclude,
    });

    await logAction("CREATE", "Task", task.id, member.id, {
      title: task.title,
      projectId,
      status: task.status,
      priority: task.priority,
    });

    return task;
  }

  async updateTask(userId: string, projectId: string, taskId: string, input: UpdateTaskInput) {
    await this.ensureProjectExists(projectId);
    const { tenantPrisma } = tenantCtx();
    const member = await resolveActorMember(userId);

    const existing = await tenantPrisma.task.findFirst({
      where: { id: taskId, projectId },
    });

    if (!existing) {
      throw ApiError.notFound("Task not found");
    }

    if (input.assigneeId) {
      await this.ensureAssigneeExists(input.assigneeId);
    }

    const updated = await tenantPrisma.task.update({
      where: { id: taskId },
      data: input,
      include: taskInclude,
    });

    await logAction("UPDATE", "Task", updated.id, member.id, input);

    return updated;
  }

  async deleteTask(userId: string, projectId: string, taskId: string) {
    await this.ensureProjectExists(projectId);
    const { tenantPrisma } = tenantCtx();
    const member = await resolveActorMember(userId);

    const existing = await tenantPrisma.task.findFirst({
      where: { id: taskId, projectId },
    });

    if (!existing) {
      throw ApiError.notFound("Task not found");
    }

    await tenantPrisma.task.delete({
      where: { id: taskId },
    });

    await logAction("DELETE", "Task", taskId, member.id, {
      title: existing.title,
      projectId,
    });

    return { message: "Task deleted successfully" };
  }
}

export const taskService = new TaskService();
