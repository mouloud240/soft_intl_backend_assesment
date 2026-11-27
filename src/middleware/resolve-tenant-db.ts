import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import { controlPrisma } from "../lib/control-prisma.js";
import { getTenantPrisma } from "../lib/tenant-db-cache.js";
import { tenantContext } from "../lib/tenant-context.js";

export async function resolveTenantDb(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const user = req.user;
  if (!user) {
    throw ApiError.unauthorized("Authentication required");
  }

  if (!user.tenantId) {
    throw ApiError.forbidden("User does not belong to any tenant");
  }

  try {
    const tenant = await controlPrisma.tenant.findUnique({
      where: { id: user.tenantId },
      include: {
        plan: {
          include: {
            features: {
              include: {
                feature: true,
              },
            },
          },
        },
      },
    });

    if (!tenant) {
      throw ApiError.notFound("Tenant not found");
    }

    if (!tenant.isActive) {
      throw ApiError.forbidden("Tenant account is deactivated");
    }

    const tenantPrisma = getTenantPrisma(tenant.dbUrl);

    const enabledFeatures = new Set<string>();
    if (tenant.plan?.features) {
      for (const pf of tenant.plan.features) {
        if (pf.enabled) {
          enabledFeatures.add(pf.feature.key);
        }
      }
    }

    tenantContext.run(
      {
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          planId: tenant.planId,
        },
        tenantPrisma,
        enabledFeatures,
      },
      () => next()
    );
  } catch (error) {
    next(error);
  }
}
