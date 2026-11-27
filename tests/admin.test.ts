import test from "node:test";
import assert from "node:assert/strict";
import { ManualProvisioner } from "../src/provisioners/manual.provisioner.js";
import { ApiError } from "../src/utils/api-error.js";
import { createFeatureSchema } from "../src/modules/admin/features/feature.schema.js";
import { setPlanFeaturesSchema } from "../src/modules/admin/plans/plan.schema.js";
import { createTenantSchema } from "../src/modules/admin/tenants/tenant.schema.js";
import { createUserSchema } from "../src/modules/admin/users/user.schema.js";

test("ManualProvisioner resolves TENANT_DB_<SLUG> from env", async () => {
  const provisioner = new ManualProvisioner();
  process.env.TENANT_DB_ACME_CORP = "postgresql://localhost:5432/acme";

  const res = await provisioner.createDatabase("acme-corp");
  assert.equal(res.dbUrl, "postgresql://localhost:5432/acme");

  delete process.env.TENANT_DB_ACME_CORP;

  await assert.rejects(
    () => provisioner.createDatabase("missing-slug"),
    (err: unknown) => err instanceof ApiError && err.statusCode === 400
  );
});

test("Admin schemas validate correctly", () => {
  assert.ok(createFeatureSchema.safeParse({ key: "audit_logs", label: "Audit Logs" }).success);
  assert.ok(!createFeatureSchema.safeParse({ key: "Invalid-Key", label: "Bad" }).success);

  const uuid = "11111111-1111-4111-8111-111111111111";
  assert.ok(setPlanFeaturesSchema.safeParse({ features: [{ featureId: uuid, enabled: true }] }).success);
  assert.ok(!setPlanFeaturesSchema.safeParse({ features: [] }).success);

  // Tenant allows explicit dbUrl
  assert.ok(
    createTenantSchema.safeParse({
      name: "Acme",
      slug: "acme",
      planId: uuid,
      dbUrl: "postgresql://localhost:5432/acme",
    }).success
  );
  // Tenant also allows omitting dbUrl (resolved by provisioner)
  assert.ok(
    createTenantSchema.safeParse({
      name: "Acme",
      slug: "acme",
      planId: uuid,
    }).success
  );

  assert.ok(
    createUserSchema.safeParse({
      email: "user@acme.com",
      password: "Password123!",
      firstName: "Jane",
      lastName: "Doe",
      role: "TENANT_ADMIN",
      tenantId: uuid,
    }).success
  );
});
