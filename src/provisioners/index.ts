import { env } from "../config/env.js";
import type { DbProvisioner } from "./db-provisioner.interface.js";
import { ManualProvisioner } from "./manual.provisioner.js";
import { NeonProvisioner } from "./neon.provisioner.js";

export function getProvisioner(): DbProvisioner {
  if (env.PROVISIONER_TYPE === "neon") {
    return new NeonProvisioner({
      apiKey: env.NEON_API_KEY!,
      projectId: env.NEON_PROJECT_ID!,
      branchId: env.NEON_BRANCH_ID,
      dbHost: env.NEON_DB_HOST,
      dbUser: env.NEON_DB_USER!,
      dbPassword: env.NEON_DB_PASSWORD!,
    });
  }

  return new ManualProvisioner();
}

export * from "./db-provisioner.interface.js";
export * from "./manual.provisioner.js";
export * from "./neon.provisioner.js";
