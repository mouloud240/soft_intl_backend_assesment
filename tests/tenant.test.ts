import test from "node:test";
import assert from "node:assert/strict";
import { tenantContext } from "../src/lib/tenant-context.js";
import { ApiError } from "../src/utils/api-error.js";
import {
  createMemberSchema,
  updateMemberSchema,
  listMembersQuerySchema,
} from "../src/modules/members/member.schema.js";
import {
  createProjectSchema,
  updateProjectSchema,
  listProjectsQuerySchema,
} from "../src/modules/projects/project.schema.js";
import {
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema,
} from "../src/modules/tasks/task.schema.js";
import { listAuditLogsQuerySchema } from "../src/modules/audit-logs/audit-log.schema.js";
import { resolveActorMember, memberService } from "../src/modules/members/member.service.js";
import { logAction } from "../src/modules/audit-logs/audit-log.service.js";
import { analyticsService } from "../src/modules/analytics/analytics.service.js";

const uuid1 = "11111111-1111-4111-8111-111111111111";
const uuid2 = "22222222-2222-4222-8222-222222222222";

test("Tenant Schemas: Member schemas validate correctly", () => {
  // Valid member creation
  const validCreate = createMemberSchema.safeParse({
    userId: uuid1,
    displayName: "Alice Smith",
    role: "ADMIN",
    isActive: true,
  });
  assert.ok(validCreate.success);
  if (validCreate.success) {
    assert.equal(validCreate.data.role, "ADMIN");
  }

  // Default role is USER
  const defaultRole = createMemberSchema.safeParse({
    userId: uuid1,
    displayName: "Bob Jones",
  });
  assert.ok(defaultRole.success);
  if (defaultRole.success) {
    assert.equal(defaultRole.data.role, "USER");
  }

  // Invalid: missing displayName or invalid uuid
  assert.ok(!createMemberSchema.safeParse({ userId: "not-a-uuid", displayName: "Bad" }).success);
  assert.ok(!createMemberSchema.safeParse({ userId: uuid1, displayName: "" }).success);

  // Update member
  assert.ok(updateMemberSchema.safeParse({ displayName: "Updated Name" }).success);
  assert.ok(updateMemberSchema.safeParse({ role: "ADMIN", isActive: false }).success);
  assert.ok(!updateMemberSchema.safeParse({ role: "SUPER_ADMIN" }).success);

  // List query filters
  assert.ok(listMembersQuerySchema.safeParse({ page: 2, limit: 10, role: "USER" }).success);
  assert.ok(listMembersQuerySchema.safeParse({ isActive: "true" }).success);
});

test("Tenant Schemas: Project schemas validate correctly", () => {
  // Create project
  const validCreate = createProjectSchema.safeParse({
    name: "Internal Tooling",
    description: "Multi-tenant engine",
  });
  assert.ok(validCreate.success);

  // Name is required and min 1 char
  assert.ok(!createProjectSchema.safeParse({ name: "" }).success);
  assert.ok(!createProjectSchema.safeParse({}).success);

  // Update project
  assert.ok(updateProjectSchema.safeParse({ name: "Renamed Project" }).success);
  assert.ok(updateProjectSchema.safeParse({ status: "ARCHIVED" }).success);
  assert.ok(!updateProjectSchema.safeParse({ status: "DELETED" }).success);

  // Query filters
  assert.ok(listProjectsQuerySchema.safeParse({ status: "ACTIVE" }).success);
});

test("Tenant Schemas: Task schemas validate correctly", () => {
  // Create task
  const validTask = createTaskSchema.safeParse({
    title: "Implement database connection pooling",
    description: "Use LRU cache with idle timeouts",
    priority: "HIGH",
    assigneeId: uuid2,
  });
  assert.ok(validTask.success);
  if (validTask.success) {
    assert.equal(validTask.data.status, "TODO");
    assert.equal(validTask.data.priority, "HIGH");
  }

  // Defaults
  const minimalTask = createTaskSchema.safeParse({
    title: "Minimal Task",
  });
  assert.ok(minimalTask.success);
  if (minimalTask.success) {
    assert.equal(minimalTask.data.status, "TODO");
    assert.equal(minimalTask.data.priority, "MEDIUM");
  }

  // Invalid priority / status
  assert.ok(!createTaskSchema.safeParse({ title: "Bad", priority: "CRITICAL" }).success);
  assert.ok(!createTaskSchema.safeParse({ title: "Bad", status: "CANCELLED" }).success);

  // Update task
  assert.ok(updateTaskSchema.safeParse({ status: "DONE" }).success);
  assert.ok(updateTaskSchema.safeParse({ priority: "LOW", dueDate: new Date().toISOString() }).success);

  // Task list query
  assert.ok(listTasksQuerySchema.safeParse({ status: "IN_PROGRESS", priority: "HIGH" }).success);
  assert.ok(listTasksQuerySchema.safeParse({ assigneeId: uuid2 }).success);
});

test("Tenant Schemas: Audit Log query schema validates correctly", () => {
  assert.ok(listAuditLogsQuerySchema.safeParse({ action: "CREATE", entityType: "Project" }).success);
  assert.ok(listAuditLogsQuerySchema.safeParse({ memberId: uuid1 }).success);
  assert.ok(!listAuditLogsQuerySchema.safeParse({ action: "INVALID_ACTION" }).success);
});

test("MemberService: resolveActorMember enforces active member presence", async () => {
  // Case 1: Member found and active
  const mockActiveMember = { id: uuid1, userId: "user-1", displayName: "Alice", role: "ADMIN", isActive: true };
  const mockTenantContext = {
    tenant: { id: "t1", name: "Tenant 1", slug: "t1", planId: "p1" },
    tenantPrisma: {
      member: {
        findUnique: async ({ where }: { where: { userId?: string; id?: string } }) => {
          if (where.userId === "user-1") return mockActiveMember;
          return null;
        },
      },
    } as any,
    enabledFeatures: new Set(["PROJECTS", "TASKS", "AUDIT_LOGS", "ANALYTICS"]),
  };

  await tenantContext.run(mockTenantContext, async () => {
    const member = await resolveActorMember("user-1");
    assert.equal(member.id, uuid1);
    assert.equal(member.displayName, "Alice");

    // Case 2: Member not found -> throws 403 ApiError
    await assert.rejects(
      () => resolveActorMember("unknown-user"),
      (err: unknown) => err instanceof ApiError && err.statusCode === 403
    );
  });

  // Case 3: Member inactive -> throws 403 ApiError
  const mockInactiveContext = {
    tenant: { id: "t1", name: "Tenant 1", slug: "t1", planId: "p1" },
    tenantPrisma: {
      member: {
        findUnique: async () => ({ ...mockActiveMember, isActive: false }),
      },
    } as any,
    enabledFeatures: new Set(["PROJECTS"]),
  };

  await tenantContext.run(mockInactiveContext, async () => {
    await assert.rejects(
      () => resolveActorMember("user-1"),
      (err: unknown) => err instanceof ApiError && err.statusCode === 403
    );
  });
});

test("AuditLogService: logAction creates tenant audit log entries", async () => {
  let createdLog: any = null;
  const mockTenantContext = {
    tenant: { id: "t1", name: "Tenant 1", slug: "t1", planId: "p1" },
    tenantPrisma: {
      auditLog: {
        create: async ({ data }: { data: any }) => {
          createdLog = data;
          return { id: "audit-1", ...data, createdAt: new Date() };
        },
      },
    } as any,
    enabledFeatures: new Set(["AUDIT_LOGS"]),
  };

  await tenantContext.run(mockTenantContext, async () => {
    const res = await logAction("CREATE", "Project", "proj-1", "member-1", {
      name: "Super Project",
    });

    assert.equal(res.id, "audit-1");
    assert.equal(createdLog.action, "CREATE");
    assert.equal(createdLog.entityType, "Project");
    assert.equal(createdLog.entityId, "proj-1");
    assert.equal(createdLog.memberId, "member-1");
    assert.deepEqual(createdLog.changes, { name: "Super Project" });
  });
});

test("AnalyticsService: getOverview returns aggregated stats", async () => {
  const mockTenantContext = {
    tenant: { id: "t1", name: "Tenant 1", slug: "t1", planId: "p1" },
    tenantPrisma: {
      project: {
        count: async () => 5,
      },
      task: {
        count: async () => 20,
        groupBy: async ({ by }: { by: string[] }) => {
          if (by[0] === "status") {
            return [
              { status: "TODO", _count: { _all: 10 } },
              { status: "IN_PROGRESS", _count: { _all: 6 } },
              { status: "DONE", _count: { _all: 4 } },
            ];
          }
          if (by[0] === "priority") {
            return [
              { priority: "LOW", _count: { _all: 5 } },
              { priority: "MEDIUM", _count: { _all: 10 } },
              { priority: "HIGH", _count: { _all: 5 } },
            ];
          }
          return [];
        },
      },
      member: {
        count: async () => 3,
      },
    } as any,
    enabledFeatures: new Set(["ANALYTICS"]),
  };

  await tenantContext.run(mockTenantContext, async () => {
    const overview = await analyticsService.getOverview();
    assert.equal(overview.totalProjects, 5);
    assert.equal(overview.totalTasks, 20);
    assert.equal(overview.totalMembers, 3);
    assert.equal(overview.tasksByStatus.length, 3);
    assert.equal(overview.tasksByPriority.length, 3);
  });
});
