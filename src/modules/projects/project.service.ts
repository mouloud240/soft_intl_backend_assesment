import { tenantCtx } from "../../lib/tenant-context.js";
import { ApiError } from "../../utils/api-error.js";
import { formatPaginatedResponse, type PaginationParams } from "../../utils/pagination.js";
import { resolveActorMember } from "../members/member.service.js";
import { logAction } from "../audit-logs/audit-log.service.js";
import type {
  CreateProjectInput,
  UpdateProjectInput,
  ListProjectsQuery,
} from "./project.schema.js";

const projectInclude = {
  createdBy: {
    select: {
      id: true,
      displayName: true,
      role: true,
    },
  },
  _count: {
    select: {
      tasks: true,
    },
  },
} as const;

export class ProjectService {
  async listProjects(pagination: PaginationParams, filters: ListProjectsQuery) {
    const { tenantPrisma } = tenantCtx();
    const where: { status?: "ACTIVE" | "ARCHIVED" } = {};

    if (filters.status) {
      where.status = filters.status;
    }

    const [projects, total] = await Promise.all([
      tenantPrisma.project.findMany({
        where,
        include: projectInclude,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
      }),
      tenantPrisma.project.count({ where }),
    ]);

    return formatPaginatedResponse(projects, total, pagination);
  }

  async getProjectById(projectId: string) {
    const { tenantPrisma } = tenantCtx();
    const project = await tenantPrisma.project.findUnique({
      where: { id: projectId },
      include: projectInclude,
    });

    if (!project) {
      throw ApiError.notFound("Project not found");
    }

    return project;
  }

  async createProject(userId: string, input: CreateProjectInput) {
    const { tenantPrisma } = tenantCtx();
    const member = await resolveActorMember(userId);

    const project = await tenantPrisma.project.create({
      data: {
        name: input.name,
        description: input.description,
        createdById: member.id,
      },
      include: projectInclude,
    });

    await logAction("CREATE", "Project", project.id, member.id, {
      name: project.name,
      description: project.description,
    });

    return project;
  }

  async updateProject(userId: string, projectId: string, input: UpdateProjectInput) {
    const { tenantPrisma } = tenantCtx();
    const member = await resolveActorMember(userId);

    const existing = await tenantPrisma.project.findUnique({
      where: { id: projectId },
    });

    if (!existing) {
      throw ApiError.notFound("Project not found");
    }

    const updated = await tenantPrisma.project.update({
      where: { id: projectId },
      data: input,
      include: projectInclude,
    });

    await logAction("UPDATE", "Project", updated.id, member.id, input);

    return updated;
  }

  async archiveProject(userId: string, projectId: string) {
    const { tenantPrisma } = tenantCtx();
    const member = await resolveActorMember(userId);

    const existing = await tenantPrisma.project.findUnique({
      where: { id: projectId },
    });

    if (!existing) {
      throw ApiError.notFound("Project not found");
    }

    const archived = await tenantPrisma.project.update({
      where: { id: projectId },
      data: { status: "ARCHIVED" },
      include: projectInclude,
    });

    await logAction("DELETE", "Project", archived.id, member.id, {
      status: "ARCHIVED",
    });

    return archived;
  }
}

export const projectService = new ProjectService();
