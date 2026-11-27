import { z } from "zod";

export const tenantIdParamSchema = z.object({
  id: z.string().uuid("Invalid tenant ID"),
});

export const listTenantsQuerySchema = z.object({
  isActive: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
  planId: z.string().uuid("Invalid plan ID").optional(),
});

export const createTenantSchema = z.object({
  name: z.string().min(1, "Tenant name is required"),
  slug: z
    .string()
    .min(1, "Tenant slug is required")
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  planId: z.string().uuid("Invalid plan ID"),
  dbUrl: z.string().min(1, "dbUrl cannot be empty").optional(),
  isActive: z.boolean().optional(),
});

export const updateTenantSchema = z.object({
  name: z.string().min(1, "Tenant name cannot be empty").optional(),
  planId: z.string().uuid("Invalid plan ID").optional(),
  dbUrl: z.string().min(1, "dbUrl cannot be empty").optional(),
  isActive: z.boolean().optional(),
});

export type ListTenantsQuery = z.infer<typeof listTenantsQuerySchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
