import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z
  .object({
    PORT: z.string().default("4000").transform((val) => parseInt(val, 10)),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    CONTROL_DATABASE_URL: z.string().min(1, "CONTROL_DATABASE_URL is required"),
    TENANT_DATABASE_URL: z.string().optional(),
    JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),
    JWT_REFRESH_SECRET: z.string().min(1, "JWT_REFRESH_SECRET is required"),
    JWT_EXPIRES_IN: z.string().default("15m"),
    JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
    CORS_ORIGIN: z.string().default("*"),

    // Database Provisioner Configuration
    PROVISIONER_TYPE: z.enum(["manual", "neon"]).default("manual"),
    NEON_API_KEY: z.string().optional(),
    NEON_PROJECT_ID: z.string().optional(),
    NEON_BRANCH_ID: z.string().optional(),
    NEON_DB_HOST: z.string().optional(),
    NEON_DB_USER: z.string().optional(),
    NEON_DB_PASSWORD: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.PROVISIONER_TYPE === "neon") {
      if (!data.NEON_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "NEON_API_KEY is required when PROVISIONER_TYPE is 'neon'",
          path: ["NEON_API_KEY"],
        });
      }
      if (!data.NEON_PROJECT_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "NEON_PROJECT_ID is required when PROVISIONER_TYPE is 'neon'",
          path: ["NEON_PROJECT_ID"],
        });
      }
      if (!data.NEON_DB_USER) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "NEON_DB_USER is required when PROVISIONER_TYPE is 'neon'",
          path: ["NEON_DB_USER"],
        });
      }
      if (!data.NEON_DB_PASSWORD) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "NEON_DB_PASSWORD is required when PROVISIONER_TYPE is 'neon'",
          path: ["NEON_DB_PASSWORD"],
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:", parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
