import "dotenv/config";
import { controlPrisma } from "../src/lib/control-prisma.js";
import { getTenantPrisma } from "../src/lib/tenant-db-cache.js";

export async function seedTenants() {
  console.log("Seeding tenant databases...");

  const tenants = await controlPrisma.tenant.findMany({
    where: { isActive: true },
    include: { users: true },
  });

  if (tenants.length === 0) {
    console.log("No active tenants found in control plane. Run seed:control first.");
    return;
  }

  for (const tenant of tenants) {
    console.log(`Seeding tenant "${tenant.name}" (${tenant.slug})...`);
    const tenantDb = getTenantPrisma(tenant.dbUrl);

    // 1. Upsert Member profiles matching control-plane users
    const members: Array<{ id: string; userId: string; displayName: string; role: string }> = [];
    for (const user of tenant.users) {
      const displayName = `${user.firstName} ${user.lastName}`;
      const memberRole = user.role === "TENANT_ADMIN" ? "ADMIN" : "USER";

      const member = await tenantDb.member.upsert({
        where: { userId: user.id },
        update: { displayName, role: memberRole, isActive: user.isActive },
        create: {
          userId: user.id,
          displayName,
          role: memberRole,
          isActive: user.isActive,
        },
      });
      members.push(member);
    }

    const adminMember = members.find((m) => m.role === "ADMIN") ?? members[0];
    const regularMember = members.find((m) => m.role === "USER") ?? adminMember;

    if (!adminMember) {
      console.log(`  No users found for tenant ${tenant.slug}, skipping sample data.`);
      continue;
    }

    // 2. Seed sample projects, tasks, and audit logs if none exist yet
    const existingProjects = await tenantDb.project.count();
    if (existingProjects > 0) {
      console.log(`  Tenant ${tenant.slug} already has projects, skipping sample projects/tasks.`);
      continue;
    }

    const projectAlpha = await tenantDb.project.create({
      data: {
        name: `${tenant.name} Core Platform`,
        description: `Primary product roadmap and engineering tasks for ${tenant.name}`,
        status: "ACTIVE",
        createdById: adminMember.id,
      },
    });

    await tenantDb.auditLog.create({
      data: {
        action: "CREATE",
        entityType: "Project",
        entityId: projectAlpha.id,
        memberId: adminMember.id,
        changes: { name: projectAlpha.name, status: "ACTIVE" },
      },
    });

    const projectBeta = await tenantDb.project.create({
      data: {
        name: "Q4 Customer Onboarding",
        description: "Streamline enterprise onboarding workflows",
        status: "ACTIVE",
        createdById: adminMember.id,
      },
    });

    await tenantDb.auditLog.create({
      data: {
        action: "CREATE",
        entityType: "Project",
        entityId: projectBeta.id,
        memberId: adminMember.id,
        changes: { name: projectBeta.name, status: "ACTIVE" },
      },
    });

    const sampleTasks = [
      {
        title: "Configure SSO & RBAC policies",
        description: "Ensure tenant roles map cleanly to workspace permissions",
        status: "DONE" as const,
        priority: "HIGH" as const,
        projectId: projectAlpha.id,
        assigneeId: adminMember.id,
        createdById: adminMember.id,
      },
      {
        title: "Set up automated backups",
        description: "Configure daily point-in-time recovery snapshots",
        status: "IN_PROGRESS" as const,
        priority: "HIGH" as const,
        projectId: projectAlpha.id,
        assigneeId: regularMember.id,
        createdById: adminMember.id,
      },
      {
        title: "Design welcome email templates",
        description: "Create transactional templates for newly invited members",
        status: "TODO" as const,
        priority: "MEDIUM" as const,
        projectId: projectBeta.id,
        assigneeId: regularMember.id,
        createdById: adminMember.id,
      },
      {
        title: "Review compliance checklist",
        description: "Verify audit log retention policy",
        status: "TODO" as const,
        priority: "LOW" as const,
        projectId: projectBeta.id,
        assigneeId: null,
        createdById: adminMember.id,
      },
    ];

    for (const taskData of sampleTasks) {
      const task = await tenantDb.task.create({ data: taskData });
      await tenantDb.auditLog.create({
        data: {
          action: "CREATE",
          entityType: "Task",
          entityId: task.id,
          memberId: adminMember.id,
          changes: {
            title: task.title,
            projectId: task.projectId,
            status: task.status,
            priority: task.priority,
          },
        },
      });
    }

    console.log(`  Seeded tenant ${tenant.slug} with ${members.length} members, 2 projects, and ${sampleTasks.length} tasks.`);
  }

  console.log("Tenant databases seeded successfully.");
}

const isMain = process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js");
if (isMain) {
  seedTenants()
    .catch((err) => {
      console.error("Failed to seed tenant databases:", err);
      process.exit(1);
    })
    .finally(async () => {
      await controlPrisma.$disconnect();
    });
}
