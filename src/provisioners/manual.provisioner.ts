import { ApiError } from "../utils/api-error.js";
import type { DbProvisioner } from "./db-provisioner.interface.js";

export class ManualProvisioner implements DbProvisioner {
  async createDatabase(tenantSlug: string): Promise<{ dbUrl: string }> {
    const key = `TENANT_DB_${tenantSlug.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
    const dbUrl = process.env[key];

    if (!dbUrl) {
      throw ApiError.badRequest(
        `No pre-provisioned DB configured for slug '${tenantSlug}' (expected env var ${key} or explicit dbUrl)`
      );
    }

    return { dbUrl };
  }

  async deleteDatabase(_tenantSlug: string): Promise<void> {
    // No-op for manual provisioner
  }
}
