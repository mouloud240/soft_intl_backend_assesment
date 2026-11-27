import { controlPrisma } from "../../../lib/control-prisma.js";
import { ManualProvisioner } from "../../../provisioners/manual.provisioner.js";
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
  constructor(private readonly provisioner: DbProvisioner = new ManualProvisioner()) {}

  async listTenants(pagination: PaginationParams, filters: ListTenantsQuery) {
    const where: { isActive?: boolean; planId?: string } = {};
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }
    if (filters.planId) {
      where.planId = filters.planId;
    }

    const [tenants, total] = await Promise.all([
      controlPrisma.tenant.findMany({
        where,
        select: tenantSelect,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
      }),
      controlPrisma.tenant.count({ where }),
    ]);

    return formatPaginatedResponse(tenants, total, pagination);
  }

  async getTenantById(id: string) {
    const tenant = await controlPrisma.tenant.findUnique({
      where: { id },
      select: tenantSelect,
    });

    if (!tenant) {
      throw ApiError.notFound("Tenant not found");
    }

    return tenant;
  }

  async createTenant(input: CreateTenantInput) {
    const existingSlug = await controlPrisma.tenant.findUnique({
      where: { slug: input.slug },
    });

    if (existingSlug) {
      throw ApiError.conflict(`Tenant with slug '${input.slug}' already exists`);
    }

    const plan = await controlPrisma.plan.findUnique({
      where: { id: input.planId },
    });

    if (!plan) {
      throw ApiError.badRequest("Specified plan does not exist");
    }

    const dbUrl = input.dbUrl
      ? input.dbUrl
      : (await this.provisioner.createDatabase(input.slug)).dbUrl;

    return controlPrisma.tenant.create({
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
    const existing = await controlPrisma.tenant.findUnique({
      where: { id },
    });

    if (!existing) {
      throw ApiError.notFound("Tenant not found");
    }

    if (input.planId) {
      const plan = await controlPrisma.plan.findUnique({
        where: { id: input.planId },
      });
      if (!plan) {
        throw ApiError.badRequest("Specified plan does not exist");
      }
    }

    return controlPrisma.tenant.update({
      where: { id },
      data: input,
      select: tenantSelect,
    });
  }
}

export const tenantService = new TenantService();
