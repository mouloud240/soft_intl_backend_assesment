import { z } from "zod";

export const memberIdParamSchema = z.object({
  memberId: z.string().uuid("Invalid member ID"),
});

export const memberRoleEnum = z.enum(["ADMIN", "USER"]);

export const listMembersQuerySchema = z.object({
  role: memberRoleEnum.optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export const createMemberSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  displayName: z.string().min(1, "Display name is required"),
  role: memberRoleEnum.default("USER"),
  isActive: z.boolean().optional(),
});

export const updateMemberSchema = z.object({
  displayName: z.string().min(1, "Display name cannot be empty").optional(),
  role: memberRoleEnum.optional(),
  isActive: z.boolean().optional(),
});

export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
