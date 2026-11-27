import { tenantCtx } from "../../lib/tenant-context.js";
import { ApiError } from "../../utils/api-error.js";
import { formatPaginatedResponse, type PaginationParams } from "../../utils/pagination.js";
import type {
  CreateMemberInput,
  UpdateMemberInput,
  ListMembersQuery,
} from "./member.schema.js";

export async function resolveActorMember(userId: string) {
  const { tenantPrisma } = tenantCtx();
  const member = await tenantPrisma.member.findUnique({
    where: { userId },
  });

  if (!member || !member.isActive) {
    throw ApiError.forbidden("Active tenant member profile not found for this user");
  }

  return member;
}

export class MemberService {
  async listMembers(pagination: PaginationParams, filters: ListMembersQuery) {
    const { tenantPrisma } = tenantCtx();
    const where: { role?: "ADMIN" | "USER"; isActive?: boolean } = {};

    if (filters.role) {
      where.role = filters.role;
    }
    if (filters.isActive !== undefined) {
      where.isActive = filters.isActive;
    }

    const [members, total] = await Promise.all([
      tenantPrisma.member.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { createdAt: "desc" },
      }),
      tenantPrisma.member.count({ where }),
    ]);

    return formatPaginatedResponse(members, total, pagination);
  }

  async getMemberById(memberId: string) {
    const { tenantPrisma } = tenantCtx();
    const member = await tenantPrisma.member.findUnique({
      where: { id: memberId },
    });

    if (!member) {
      throw ApiError.notFound("Member not found");
    }

    return member;
  }

  async createMember(input: CreateMemberInput) {
    const { tenantPrisma } = tenantCtx();
    const existing = await tenantPrisma.member.findUnique({
      where: { userId: input.userId },
    });

    if (existing) {
      throw ApiError.conflict("A member profile already exists for this user");
    }

    return tenantPrisma.member.create({
      data: {
        userId: input.userId,
        displayName: input.displayName,
        role: input.role,
        isActive: input.isActive ?? true,
      },
    });
  }

  async updateMember(memberId: string, input: UpdateMemberInput) {
    const { tenantPrisma } = tenantCtx();
    const existing = await tenantPrisma.member.findUnique({
      where: { id: memberId },
    });

    if (!existing) {
      throw ApiError.notFound("Member not found");
    }

    return tenantPrisma.member.update({
      where: { id: memberId },
      data: input,
    });
  }

  async deactivateMember(memberId: string) {
    const { tenantPrisma } = tenantCtx();
    const existing = await tenantPrisma.member.findUnique({
      where: { id: memberId },
    });

    if (!existing) {
      throw ApiError.notFound("Member not found");
    }

    return tenantPrisma.member.update({
      where: { id: memberId },
      data: { isActive: false },
    });
  }
}

export const memberService = new MemberService();
