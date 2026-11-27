import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import { tenantCtx } from "../lib/tenant-context.js";

export function requireFeature(featureKey: string) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    const { enabledFeatures } = tenantCtx();

    if (!enabledFeatures.has(featureKey)) {
      throw ApiError.forbidden(`Feature '${featureKey}' is not enabled for your plan`);
    }

    next();
  };
}
