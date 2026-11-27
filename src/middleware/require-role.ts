import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import type { UserRole } from "../utils/jwt.js";

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw ApiError.unauthorized("Authentication required");
    }

    if (!roles.includes(req.user.role)) {
      throw ApiError.forbidden("Insufficient permissions");
    }

    next();
  };
}
