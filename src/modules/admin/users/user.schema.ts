import { z } from "zod";

export const userIdParamSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
});

export const userRoleEnum = z.enum(["SUPER_ADMIN", "TENANT_ADMIN", "TENANT_USER"]);

export const listUsersQuerySchema = z.object({
  tenantId: z.string().uuid("Invalid tenant ID").optional(),
  role: userRoleEnum.optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export const createUserSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters long"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  role: userRoleEnum.default("TENANT_USER"),
  tenantId: z.string().uuid("Invalid tenant ID").nullable().optional(),
  isActive: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  firstName: z.string().min(1, "First name cannot be empty").optional(),
  lastName: z.string().min(1, "Last name cannot be empty").optional(),
  role: userRoleEnum.optional(),
  tenantId: z.string().uuid("Invalid tenant ID").nullable().optional(),
  isActive: z.boolean().optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
