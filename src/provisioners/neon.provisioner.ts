import { createNeonClient, type NeonClient } from "@neon/sdk";
import { ApiError } from "../utils/api-error.js";
import type { DbProvisioner } from "./db-provisioner.interface.js";

export type NeonApiClient = NeonClient<false>;

export interface NeonProvisionerConfig {
  apiKey: string;
  projectId: string;
  branchId?: string;
  dbHost?: string;
  dbUser: string;
  dbPassword: string;
  client?: NeonApiClient;
}

export class NeonProvisioner implements DbProvisioner {
  private readonly client: NeonApiClient;
  private cachedBranchId?: string;
  private cachedDbHost?: string;

  constructor(private readonly config: NeonProvisionerConfig) {
    this.client = config.client || createNeonClient({ apiKey: config.apiKey });
    this.cachedBranchId = config.branchId;
    this.cachedDbHost = config.dbHost;
  }

  /**
   * Sanitizes tenant slug to a valid PostgreSQL identifier (max 63 chars).
   */
  sanitizeDbName(tenantSlug: string): string {
    const clean = tenantSlug.toLowerCase().replace(/[^a-z0-9_]/g, "_");
    const name = `saas_tenant_${clean}`;
    return name.slice(0, 63);
  }

  /**
   * Resolves the primary/default branch ID if not provided explicitly.
   */
  async resolveBranchId(): Promise<string> {
    if (this.cachedBranchId) {
      return this.cachedBranchId;
    }

    const res = await this.client.branches.list({
      projectId: this.config.projectId,
    }).all();

    if (res.error || !res.data || res.data.length === 0) {
      throw ApiError.internal(
        `Failed to fetch Neon branches for project ${this.config.projectId}: ${res.error?.message || "No branches found"}`
      );
    }

    const branches = res.data;
    const primary = branches.find((b: any) => b.primary || b.default) || branches[0];
    if (!primary || !primary.id) {
      throw ApiError.internal(`No primary branch found for Neon project ${this.config.projectId}`);
    }

    this.cachedBranchId = primary.id;
    return primary.id;
  }

  /**
   * Resolves the database compute endpoint host for the project/branch.
   */
  async resolveDbHost(branchId: string): Promise<string> {
    if (this.cachedDbHost) {
      return this.cachedDbHost;
    }

    const res = await this.client.postgres.endpoints.list({
      projectId: this.config.projectId,
    });

    if (res.error || !res.data || res.data.length === 0) {
      throw ApiError.internal(
        `Failed to fetch Neon endpoints for project ${this.config.projectId}: ${res.error?.message || "No endpoints found"}`
      );
    }

    const endpoints = res.data;
    const matching = endpoints.find((ep: any) => ep.branch_id === branchId) || endpoints[0];
    if (!matching || !matching.host) {
      throw ApiError.internal(`No compute endpoint found for Neon project ${this.config.projectId}`);
    }

    this.cachedDbHost = matching.host;
    return matching.host;
  }

  /**
   * Creates a dedicated database for the tenant on the shared Neon project branch using @neon/sdk.
   */
  async createDatabase(tenantSlug: string): Promise<{ dbUrl: string }> {
    const branchId = await this.resolveBranchId();
    const dbHost = await this.resolveDbHost(branchId);
    const dbName = this.sanitizeDbName(tenantSlug);

    const res = await this.client.postgres.databases.create({
      projectId: this.config.projectId,
      branchId,
      name: dbName,
      owner_name: this.config.dbUser,
    });

    if (res.error) {
      const err = res.error as any;
      const status = err.status || err.statusCode;
      const msg = err.message || String(err);
      const isAlreadyExists =
        status === 409 ||
        err.code === "already_exists" ||
        msg.toLowerCase().includes("already exists");

      if (!isAlreadyExists) {
        throw ApiError.internal(`Failed to create database in Neon via SDK: ${msg}`);
      }
    }

    const encodedUser = encodeURIComponent(this.config.dbUser);
    const encodedPassword = encodeURIComponent(this.config.dbPassword);
    const dbUrl = `postgresql://${encodedUser}:${encodedPassword}@${dbHost}/${dbName}?sslmode=require`;

    return { dbUrl };
  }

  /**
   * Deletes a tenant database from Neon using @neon/sdk.
   */
  async deleteDatabase(tenantSlug: string): Promise<void> {
    const branchId = await this.resolveBranchId();
    const dbName = this.sanitizeDbName(tenantSlug);

    const res = await this.client.postgres.databases.delete({
      projectId: this.config.projectId,
      branchId,
      databaseName: dbName,
    });

    if (res.error) {
      const err = res.error as any;
      const status = err.status || err.statusCode;
      const msg = err.message || String(err);
      const isNotFound =
        status === 404 ||
        err.code === "not_found" ||
        msg.toLowerCase().includes("not found");

      if (!isNotFound) {
        throw ApiError.internal(`Failed to delete database in Neon via SDK: ${msg}`);
      }
    }
  }
}
