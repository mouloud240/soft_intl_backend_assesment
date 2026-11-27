import { z } from "zod";

export const planIdParamSchema = z.object({
  id: z.string().uuid("Invalid plan ID"),
});

export const planFeatureParamSchema = z.object({
  planId: z.string().uuid("Invalid plan ID"),
});

export const createPlanSchema = z.object({
  name: z.string().min(1, "Plan name is required"),
  description: z.string().optional(),
  price: z.number().nonnegative("Price must be non-negative").optional(),
  isActive: z.boolean().optional(),
});

export const updatePlanSchema = z.object({
  name: z.string().min(1, "Plan name cannot be empty").optional(),
  description: z.string().nullable().optional(),
  price: z.number().nonnegative("Price must be non-negative").nullable().optional(),
  isActive: z.boolean().optional(),
});

export const setPlanFeaturesSchema = z.object({
  features: z
    .array(
      z.object({
        featureId: z.string().uuid("Invalid feature ID"),
        enabled: z.boolean(),
      })
    )
    .min(1, "At least one feature toggle is required"),
});

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type SetPlanFeaturesInput = z.infer<typeof setPlanFeaturesSchema>;
