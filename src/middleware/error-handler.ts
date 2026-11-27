import { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { ApiError } from "../utils/api-error.js";
import { env } from "../config/env.js";

export const errorHandler: ErrorRequestHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: err.errors.map((e) => ({
        path: e.path.join("."),
        message: e.message,
      })),
    });
    return;
  }

  // Handle known Prisma error codes
  const anyErr = err as any;
  if (anyErr?.code === "P2002") {
    res.status(409).json({
      error: "A record with this value already exists (unique constraint violation)",
      details: anyErr.meta,
    });
    return;
  }

  if (anyErr?.code === "P2025") {
    res.status(404).json({
      error: "Record not found",
    });
    return;
  }

  // Fallback for unhandled unexpected errors
  console.error("Unhandled Error:", err);
  res.status(500).json({
    error: "Internal server error",
    ...(env.NODE_ENV === "development" ? { stack: err.stack } : {}),
  });
};
