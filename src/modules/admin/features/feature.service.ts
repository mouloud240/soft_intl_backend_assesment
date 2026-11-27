import { controlPrisma } from "../../../lib/control-prisma.js";
import { ApiError } from "../../../utils/api-error.js";
import type { CreateFeatureInput, UpdateFeatureInput } from "./feature.schema.js";

export class FeatureService {
  async listFeatures() {
    return controlPrisma.feature.findMany({
      orderBy: { createdAt: "asc" },
    });
  }

  async createFeature(input: CreateFeatureInput) {
    const existing = await controlPrisma.feature.findUnique({
      where: { key: input.key },
    });

    if (existing) {
      throw ApiError.conflict(`Feature with key '${input.key}' already exists`);
    }

    return controlPrisma.feature.create({
      data: {
        key: input.key,
        label: input.label,
        description: input.description,
      },
    });
  }

  async updateFeature(id: string, input: UpdateFeatureInput) {
    const existing = await controlPrisma.feature.findUnique({
      where: { id },
    });

    if (!existing) {
      throw ApiError.notFound("Feature not found");
    }

    return controlPrisma.feature.update({
      where: { id },
      data: input,
    });
  }

  async deleteFeature(id: string) {
    const existing = await controlPrisma.feature.findUnique({
      where: { id },
    });

    if (!existing) {
      throw ApiError.notFound("Feature not found");
    }

    await controlPrisma.feature.delete({
      where: { id },
    });

    return { message: "Feature deleted successfully" };
  }
}

export const featureService = new FeatureService();
