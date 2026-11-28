import test from "node:test";
import assert from "node:assert/strict";
import { NeonProvisioner } from "../src/provisioners/neon.provisioner.js";
import { TenantService } from "../src/modules/admin/tenants/tenant.service.js";
import { ApiError } from "../src/utils/api-error.js";
import type { DbProvisioner } from "../src/provisioners/db-provisioner.interface.js";

test("NeonProvisioner: sanitizeDbName generates safe Postgres identifiers <= 63 chars", () => {
  const provisioner = new NeonProvisioner({
    apiKey: "test-key",
    projectId: "proj-123",
    dbUser: "neondb_owner",
    dbPassword: "secret-password",
  });

  assert.equal(provisioner.sanitizeDbName("acme-corp"), "saas_tenant_acme_corp");
  assert.equal(provisioner.sanitizeDbName("Acme.Corp!@#$"), "saas_tenant_acme_corp____");

  const longSlug = "a".repeat(100);
  const sanitizedLong = provisioner.sanitizeDbName(longSlug);
  assert.ok(sanitizedLong.length <= 63);
  assert.equal(sanitizedLong.length, 63);
  assert.ok(sanitizedLong.startsWith("saas_tenant_"));
});

test("NeonProvisioner: creates database and formats connection URL with SSL using Neon SDK", async () => {
  let createdPayload: any = null;

  const mockClient = {
    branches: {
      list: () => ({
        all: async () => ({
          data: [
            { id: "br-staging", primary: false },
            { id: "br-main", primary: true },
          ],
          error: undefined,
        }),
      }),
    },
    postgres: {
      endpoints: {
        list: async () => ({
          data: [
            { id: "ep-1", host: "ep-main.us-east-2.aws.neon.tech", branch_id: "br-main" },
          ],
          error: undefined,
        }),
      },
      databases: {
        create: async (params: any) => {
          createdPayload = params;
          return { data: { id: 1, name: params.name }, error: undefined };
        },
        delete: async () => ({ data: undefined, error: undefined }),
      },
    },
  } as any;

  const provisioner = new NeonProvisioner({
    apiKey: "test-neon-key",
    projectId: "test-proj-id",
    dbUser: "my_user",
    dbPassword: "p@ssword#123",
    client: mockClient,
  });

  const res = await provisioner.createDatabase("acme");

  assert.equal(
    res.dbUrl,
    "postgresql://my_user:p%40ssword%23123@ep-main.us-east-2.aws.neon.tech/saas_tenant_acme?sslmode=require"
  );
  assert.deepEqual(createdPayload, {
    projectId: "test-proj-id",
    branchId: "br-main",
    name: "saas_tenant_acme",
    owner_name: "my_user",
  });
});

test("NeonProvisioner: handles 409 conflict idempotently when database already exists in SDK", async () => {
  const mockClient = {
    postgres: {
      databases: {
        create: async () => ({
          data: undefined,
          error: {
            status: 409,
            code: "already_exists",
            message: "Database already exists",
          },
        }),
      },
    },
  } as any;

  const provisioner = new NeonProvisioner({
    apiKey: "test-key",
    projectId: "test-proj",
    branchId: "br-fixed",
    dbHost: "fixed.neon.tech",
    dbUser: "user",
    dbPassword: "password",
    client: mockClient,
  });

  const res = await provisioner.createDatabase("acme");
  assert.equal(
    res.dbUrl,
    "postgresql://user:password@fixed.neon.tech/saas_tenant_acme?sslmode=require"
  );
});

test("NeonProvisioner: deleteDatabase sends delete request via SDK and handles 404 idempotently", async () => {
  let deleteParams: any = null;

  const mockClient = {
    postgres: {
      databases: {
        delete: async (params: any) => {
          deleteParams = params;
          return {
            data: undefined,
            error: {
              status: 404,
              code: "not_found",
              message: "Database not found",
            },
          };
        },
      },
    },
  } as any;

  const provisioner = new NeonProvisioner({
    apiKey: "test-key",
    projectId: "test-proj",
    branchId: "br-fixed",
    dbHost: "fixed.neon.tech",
    dbUser: "user",
    dbPassword: "password",
    client: mockClient,
  });

  await provisioner.deleteDatabase("acme");
  assert.deepEqual(deleteParams, {
    projectId: "test-proj",
    branchId: "br-fixed",
    databaseName: "saas_tenant_acme",
  });
});

test("TenantService: triggers auto-migration and rolls back database on migration failure", async () => {
  let createdSlug = "";
  let deletedSlug = "";
  let migratedUrl = "";

  const mockProvisioner: DbProvisioner = {
    async createDatabase(slug: string) {
      createdSlug = slug;
      return { dbUrl: `postgresql://localhost:5432/tenant_${slug}` };
    },
    async deleteDatabase(slug: string) {
      deletedSlug = slug;
    },
  };

  const failingMigrator = async (dbUrl: string) => {
    migratedUrl = dbUrl;
    throw new Error("Simulated connection timeout during migration");
  };

  const mockPrisma = {
    tenant: {
      findUnique: async () => null,
      create: async (args: any) => ({
        id: "new-id",
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
        plan: { id: args.data.planId, name: "Basic", price: 29, isActive: true },
        _count: { users: 0 },
      }),
    },
    plan: {
      findUnique: async () => ({ id: "11111111-1111-4111-8111-111111111111", name: "Basic" }),
    },
  } as any;

  const service = new TenantService(mockProvisioner, failingMigrator, mockPrisma);

  await assert.rejects(
    () =>
      service.createTenant({
        name: "Acme",
        slug: "acme-test-rollback",
        planId: "11111111-1111-4111-8111-111111111111",
      }),
    (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.statusCode, 500);
      assert.ok(err.message.includes("Simulated connection timeout"));
      return true;
    }
  );

  assert.equal(createdSlug, "acme-test-rollback");
  assert.equal(migratedUrl, "postgresql://localhost:5432/tenant_acme-test-rollback");
  assert.equal(deletedSlug, "acme-test-rollback", "Expected database to be rolled back on failure");
});
