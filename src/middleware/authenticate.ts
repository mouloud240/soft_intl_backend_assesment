import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/api-error.js";
import { verifyAccessToken } from "../utils/jwt.js";

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    throw ApiError.unauthorized("Missing or invalid authorization header");
  }

  const [scheme,token] = authHeader.split(" ")
  if (scheme !== "Bearer") {
    throw ApiError.unauthorized("Missing or invalid authorization header");
  }
  if (!token) {
    throw ApiError.unauthorized("Missing or invalid authorization header");
  }

  const payload = verifyAccessToken(token);
  req.user = payload;
  next();
}
