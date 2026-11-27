import { z } from "zod";

export const projectIdParamSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
});

export const projectStatusEnum = z.enum(["ACTIVE", "ARCHIVED"]);

export const listProjectsQuerySchema = z.object({
  status: projectStatusEnum.optional(),
});

export const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required"),
  description: z.string().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1, "Project name cannot be empty").optional(),
  description: z.string().nullable().optional(),
  status: projectStatusEnum.optional(),
});

export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
