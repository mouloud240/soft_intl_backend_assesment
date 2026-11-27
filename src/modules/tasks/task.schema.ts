import { z } from "zod";

export const projectTasksParamSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
});

export const taskParamSchema = z.object({
  projectId: z.string().uuid("Invalid project ID"),
  taskId: z.string().uuid("Invalid task ID"),
});

export const taskStatusEnum = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
export const priorityEnum = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const listTasksQuerySchema = z.object({
  status: taskStatusEnum.optional(),
  assigneeId: z.string().uuid("Invalid assignee ID").optional(),
  priority: priorityEnum.optional(),
});

export const createTaskSchema = z.object({
  title: z.string().min(1, "Task title is required"),
  description: z.string().optional(),
  status: taskStatusEnum.default("TODO"),
  priority: priorityEnum.default("MEDIUM"),
  assigneeId: z.string().uuid("Invalid assignee ID").nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1, "Task title cannot be empty").optional(),
  description: z.string().nullable().optional(),
  status: taskStatusEnum.optional(),
  priority: priorityEnum.optional(),
  assigneeId: z.string().uuid("Invalid assignee ID").nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
});

export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
