import { controlPrisma } from "../../../lib/control-prisma.js";
import { ApiError } from "../../../utils/api-error.js";
import type {
  CreatePlanInput,
  UpdatePlanInput,
  SetPlanFeaturesInput,
} from "./plan.schema.js";

const planWithFeaturesInclude = {
  features: {
    include: {
      feature: true,
    },
  },
} as const;

export class PlanService {
  async listPlans() {
    return controlPrisma.plan.findMany({
      include: planWithFeaturesInclude,
      orderBy: { createdAt: "asc" },
    });
  }

  async getPlanById(id: string) {
    const plan = await controlPrisma.plan.findUnique({
      where: { id },
      include: planWithFeaturesInclude,
    });

    if (!plan) {
      throw ApiError.notFound("Plan not found");
    }

    return plan;
  }

  async createPlan(input: CreatePlanInput) {
    const existing = await controlPrisma.plan.findUnique({
      where: { name: input.name },
    });

    if (existing) {
      throw ApiError.conflict(`Plan '${input.name}' already exists`);
    }

    return controlPrisma.plan.create({
      data: {
        name: input.name,
        description: input.description,
        price: input.price,
        isActive: input.isActive ?? true,
      },
      include: planWithFeaturesInclude,
    });
  }

  async updatePlan(id: string, input: UpdatePlanInput) {
    const existing = await controlPrisma.plan.findUnique({
      where: { id },
    });

    if (!existing) {
      throw ApiError.notFound("Plan not found");
    }

    if (input.name && input.name !== existing.name) {
      const nameTaken = await controlPrisma.plan.findUnique({
        where: { name: input.name },
      });
      if (nameTaken) {
        throw ApiError.conflict(`Plan '${input.name}' already exists`);
      }
    }

    return controlPrisma.plan.update({
      where: { id },
      data: input,
      include: planWithFeaturesInclude,
    });
  }

  async setPlanFeatures(planId: string, input: SetPlanFeaturesInput) {
    const plan = await controlPrisma.plan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw ApiError.notFound("Plan not found");
    }

    const featureIds = input.features.map((f) => f.featureId);
    const existingFeatures = await controlPrisma.feature.findMany({
      where: { id: { in: featureIds } },
      select: { id: true },
    });

    if (existingFeatures.length !== new Set(featureIds).size) {
      throw ApiError.badRequest("One or more feature IDs do not exist");
    }

    await controlPrisma.$transaction(
      input.features.map((f) =>
        controlPrisma.planFeature.upsert({
          where: {
            planId_featureId: {
              planId,
              featureId: f.featureId,
            },
          },
          update: { enabled: f.enabled },
          create: {
            planId,
            featureId: f.featureId,
            enabled: f.enabled,
          },
        })
      )
    );

    return this.getPlanById(planId);
  }
}

export const planService = new PlanService();
