import "dotenv/config";
import { controlPrisma } from "../src/lib/control-prisma.js";
import { hashPassword } from "../src/utils/password.js";

const DEFAULT_PASSWORD = "Password123!";

export async function seedControl() {
  console.log("Seeding control plane database...");

  // 1. Features
  const featureDefs = [
    {
      key: "PROJECTS",
      label: "Projects",
      description: "Create, update, and archive tenant projects",
    },
    {
      key: "TASKS",
      label: "Tasks",
      description: "Create, assign, and track tasks within projects",
    },
    {
      key: "AUDIT_LOGS",
      label: "Audit Logs",
      description: "View detailed activity and audit trails for tenant actions",
    },
    {
      key: "ANALYTICS",
      label: "Analytics",
      description: "View tenant-wide project and task analytics overview",
    },
  ];

  const features: Record<string, { id: string; key: string }> = {};
  for (const feat of featureDefs) {
    const record = await controlPrisma.feature.upsert({
      where: { key: feat.key },
      update: { label: feat.label, description: feat.description },
      create: feat,
    });
    features[feat.key] = record;
  }

  // 2. Plans
  const basicPlan = await controlPrisma.plan.upsert({
    where: { name: "Basic" },
    update: { description: "Core project and task management", price: 29.0 },
    create: {
      name: "Basic",
      description: "Core project and task management",
      price: 29.0,
    },
  });

  const proPlan = await controlPrisma.plan.upsert({
    where: { name: "Pro" },
    update: { description: "Full suite with audit logs and analytics", price: 99.0 },
    create: {
      name: "Pro",
      description: "Full suite with audit logs and analytics",
      price: 99.0,
    },
  });

  // 3. PlanFeature matrix
  const basicMatrix: Array<[string, boolean]> = [
    ["PROJECTS", true],
    ["TASKS", true],
    ["AUDIT_LOGS", false],
    ["ANALYTICS", false],
  ];

  for (const [key, enabled] of basicMatrix) {
    await controlPrisma.planFeature.upsert({
      where: {
        planId_featureId: {
          planId: basicPlan.id,
          featureId: features[key].id,
        },
      },
      update: { enabled },
      create: {
        planId: basicPlan.id,
        featureId: features[key].id,
        enabled,
      },
    });
  }

  for (const key of Object.keys(features)) {
    await controlPrisma.planFeature.upsert({
      where: {
        planId_featureId: {
          planId: proPlan.id,
          featureId: features[key].id,
        },
      },
      update: { enabled: true },
      create: {
        planId: proPlan.id,
        featureId: features[key].id,
        enabled: true,
      },
    });
  }

  // 4. Super Admin
  const passwordHash = await hashPassword(DEFAULT_PASSWORD);

  await controlPrisma.user.upsert({
    where: { email: "admin@saas.com" },
    update: {
      firstName: "Platform",
      lastName: "Admin",
      role: "SUPER_ADMIN",
      isActive: true,
    },
    create: {
      email: "admin@saas.com",
      passwordHash,
      firstName: "Platform",
      lastName: "Admin",
      role: "SUPER_ADMIN",
      tenantId: null,
    },
  });

  // 5. Tenants
  const acmeDbUrl =
    process.env.TENANT_DB_ACME ??
    "postgresql://user:password@localhost:5432/saas_tenant_acme?schema=public";
  const globexDbUrl =
    process.env.TENANT_DB_GLOBEX ??
    "postgresql://user:password@localhost:5432/saas_tenant_globex?schema=public";

  const acmeTenant = await controlPrisma.tenant.upsert({
    where: { slug: "acme" },
    update: { name: "Acme Corp", planId: basicPlan.id, dbUrl: acmeDbUrl, isActive: true },
    create: {
      name: "Acme Corp",
      slug: "acme",
      planId: basicPlan.id,
      dbUrl: acmeDbUrl,
    },
  });

  const globexTenant = await controlPrisma.tenant.upsert({
    where: { slug: "globex" },
    update: { name: "Globex Inc", planId: proPlan.id, dbUrl: globexDbUrl, isActive: true },
    create: {
      name: "Globex Inc",
      slug: "globex",
      planId: proPlan.id,
      dbUrl: globexDbUrl,
    },
  });

  // 6. Tenant Users
  const tenantUsers = [
    {
      email: "admin@acme.com",
      firstName: "Alice",
      lastName: "Acme",
      role: "TENANT_ADMIN" as const,
      tenantId: acmeTenant.id,
    },
    {
      email: "user@acme.com",
      firstName: "Bob",
      lastName: "Acme",
      role: "TENANT_USER" as const,
      tenantId: acmeTenant.id,
    },
    {
      email: "admin@globex.com",
      firstName: "Grace",
      lastName: "Globex",
      role: "TENANT_ADMIN" as const,
      tenantId: globexTenant.id,
    },
    {
      email: "user@globex.com",
      firstName: "Gary",
      lastName: "Globex",
      role: "TENANT_USER" as const,
      tenantId: globexTenant.id,
    },
  ];

  for (const user of tenantUsers) {
    await controlPrisma.user.upsert({
      where: { email: user.email },
      update: {
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        tenantId: user.tenantId,
        isActive: true,
      },
      create: {
        ...user,
        passwordHash,
      },
    });
  }

  console.log("Control plane database seeded successfully.");
}

const isMain = process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js");
if (isMain) {
  seedControl()
    .catch((err) => {
      console.error("Failed to seed control plane database:", err);
      process.exit(1);
    })
    .finally(async () => {
      await controlPrisma.$disconnect();
    });
}
