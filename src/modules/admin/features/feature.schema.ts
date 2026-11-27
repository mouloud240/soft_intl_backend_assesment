import { z } from "zod";

export const featureIdParamSchema = z.object({
  id: z.string().uuid("Invalid feature ID"),
});

export const createFeatureSchema = z.object({
  key: z
    .string()
    .min(1, "Feature key is required")
    .regex(/^[a-z0-9_]+$/, "Feature key must be lowercase alphanumeric with underscores"),
  label: z.string().min(1, "Feature label is required"),
  description: z.string().optional(),
});

export const updateFeatureSchema = z.object({
  label: z.string().min(1, "Feature label cannot be empty").optional(),
  description: z.string().nullable().optional(),
});

export type CreateFeatureInput = z.infer<typeof createFeatureSchema>;
export type UpdateFeatureInput = z.infer<typeof updateFeatureSchema>;
