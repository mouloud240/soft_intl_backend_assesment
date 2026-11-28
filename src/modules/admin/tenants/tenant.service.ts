import { controlPrisma } from "../../../lib/control-prisma.js";
import { runTenantMigration } from "../../../lib/tenant-migrator.js";
import { getProvisioner } from "../../../provisioners/index.js";
import type { DbProvisioner } from "../../../provisioners/db-provisioner.interface.js";
import { ApiError } from "../../../utils/api-error.js";
import { formatPaginatedResponse, type PaginationParams } from "../../../utils/pagination.js";
import type {
  CreateTenantInput,
  UpdateTenantInput,
  ListTenantsQuery,
} from "./tenant.schema.js";

const tenantSelect = {
  id: true,
  name: true,
  slug: true,
  planId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  plan: {
    select: {
      id: true,
      name: true,
      price: true,
      isActive: true,
    },
  },
  _count: {
    select: {
      users: true,
    },
  },
} as const;

export class TenantService {
  constructor(
    private readonly provisioner: DbProvisioner = getProvisioner(),
    private readonly migrator: (dbUrl: string) => Promise<unknown> = runTenantMigration,
    private readonly prisma = controlPrisma
  ) {}

  async listTenants(pagination: PaginationParams, filters: ListTenantsQuery) {
    const where: { isActive?: boolean; planId?: string } = {};
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }
    if (filters.planId) {
      where.planId = filters.planId;
    }

    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        select: tenantSelect,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return formatPaginatedResponse(tenants, total, pagination);
  }

  async getTenantById(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      select: tenantSelect,
    });

    if (!tenant) {
      throw ApiError.notFound("Tenant not found");
    }

    return tenant;
  }

  async createTenant(input: CreateTenantInput) {
    const existingSlug = await this.prisma.tenant.findUnique({
      where: { slug: input.slug },
    });

    if (existingSlug) {
      throw ApiError.conflict(`Tenant with slug '${input.slug}' already exists`);
    }

    const plan = await this.prisma.plan.findUnique({
      where: { id: input.planId },
    });

    if (!plan) {
      throw ApiError.badRequest("Specified plan does not exist");
    }

    let dbUrl = input.dbUrl;
    let dynamicallyProvisioned = false;

    if (!dbUrl) {
      const provisioned = await this.provisioner.createDatabase(input.slug);
      dbUrl = provisioned.dbUrl;
      dynamicallyProvisioned = true;
    }

    if (dynamicallyProvisioned) {
      try {
        await this.migrator(dbUrl);
      } catch (migrationErr) {
        // Rollback created database so an unmigrated DB is not left orphaned
        try {
          await this.provisioner.deleteDatabase(input.slug);
        } catch (cleanupErr) {
          console.error(
            `Failed to cleanup database for '${input.slug}' after migration failure:`,
            cleanupErr
          );
        }

        throw ApiError.internal(
          `Tenant database created but migration failed: ${
            migrationErr instanceof Error ? migrationErr.message : String(migrationErr)
          }`
        );
      }
    }

    return this.prisma.tenant.create({
      data: {
        name: input.name,
        slug: input.slug,
        planId: input.planId,
        dbUrl,
        isActive: input.isActive ?? true,
      },
      select: tenantSelect,
    });
  }

  async updateTenant(id: string, input: UpdateTenantInput) {
    const existing = await this.prisma.tenant.findUnique({
      where: { id },
    });

    if (!existing) {
      throw ApiError.notFound("Tenant not found");
    }

    if (input.planId) {
      const plan = await this.prisma.plan.findUnique({
        where: { id: input.planId },
      });
      if (!plan) {
        throw ApiError.badRequest("Specified plan does not exist");
      }
    }

    return this.prisma.tenant.update({
      where: { id },
      data: input,
      select: tenantSelect,
    });
  }
}

export const tenantService = new TenantService();
