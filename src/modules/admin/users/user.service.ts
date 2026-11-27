import { controlPrisma } from "../../../lib/control-prisma.js";
import { ApiError } from "../../../utils/api-error.js";
import { hashPassword } from "../../../utils/password.js";
import { formatPaginatedResponse, type PaginationParams } from "../../../utils/pagination.js";
import type {
  CreateUserInput,
  UpdateUserInput,
  ListUsersQuery,
} from "./user.schema.js";

const userSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  tenantId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  tenant: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
} as const;

export class AdminUserService {
  async listUsers(pagination: PaginationParams, filters: ListUsersQuery) {
    const where: {
      tenantId?: string;
      role?: "SUPER_ADMIN" | "TENANT_ADMIN" | "TENANT_USER";
      isActive?: boolean;
    } = {};

    if (filters.tenantId) {
      where.tenantId = filters.tenantId;
    }
    if (filters.role) {
      where.role = filters.role;
    }
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    const [users, total] = await Promise.all([
      controlPrisma.user.findMany({
        where,
        select: userSelect,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
      }),
      controlPrisma.user.count({ where }),
    ]);

    return formatPaginatedResponse(users, total, pagination);
  }

  async createUser(input: CreateUserInput) {
    const existing = await controlPrisma.user.findUnique({
      where: { email: input.email },
    });

    if (existing) {
      throw ApiError.conflict(`User with email '${input.email}' already exists`);
    }

    if (input.role !== "SUPER_ADMIN") {
      if (!input.tenantId) {
        throw ApiError.badRequest("tenantId is required for non-SUPER_ADMIN users");
      }
      const tenant = await controlPrisma.tenant.findUnique({
        where: { id: input.tenantId },
      });
      if (!tenant) {
        throw ApiError.badRequest("Specified tenant does not exist");
      }
    } else if (input.tenantId) {
      const tenant = await controlPrisma.tenant.findUnique({
        where: { id: input.tenantId },
      });
      if (!tenant) {
        throw ApiError.badRequest("Specified tenant does not exist");
      }
    }

    const passwordHash = await hashPassword(input.password);

    return controlPrisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        role: input.role,
        tenantId: input.tenantId ?? null,
        isActive: input.isActive ?? true,
      },
      select: userSelect,
    });
  }

  async updateUser(userId: string, input: UpdateUserInput) {
    const existing = await controlPrisma.user.findUnique({
      where: { id: userId },
    });

    if (!existing) {
      throw ApiError.notFound("User not found");
    }

    const nextRole = input.role ?? existing.role;
    const nextTenantId = input.tenantId !== undefined ? input.tenantId : existing.tenantId;

    if (nextRole !== "SUPER_ADMIN" && !nextTenantId) {
      throw ApiError.badRequest("tenantId is required for non-SUPER_ADMIN users");
    }

    if (input.tenantId) {
      const tenant = await controlPrisma.tenant.findUnique({
        where: { id: input.tenantId },
      });
      if (!tenant) {
        throw ApiError.badRequest("Specified tenant does not exist");
      }
    }

    return controlPrisma.user.update({
      where: { id: userId },
      data: input,
      select: userSelect,
    });
  }
}

export const adminUserService = new AdminUserService();
