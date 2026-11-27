import test from "node:test";
import assert from "node:assert/strict";
import { swaggerSpec } from "../src/config/swagger.js";

test("Swagger spec generation: loads OpenAPI spec with paths", () => {
  assert.ok(swaggerSpec);
  assert.equal(swaggerSpec.openapi, "3.0.0");
  assert.ok(swaggerSpec.paths);

  // Check auth endpoints
  assert.ok(swaggerSpec.paths["/api/auth/register"]);
  assert.ok(swaggerSpec.paths["/api/auth/login"]);
  assert.ok(swaggerSpec.paths["/api/auth/refresh"]);
  assert.ok(swaggerSpec.paths["/api/auth/logout"]);
  assert.ok(swaggerSpec.paths["/api/auth/me"]);

  // Check admin endpoints
  assert.ok(swaggerSpec.paths["/api/admin/features"]);
  assert.ok(swaggerSpec.paths["/api/admin/features/{id}"]);
  assert.ok(swaggerSpec.paths["/api/admin/plans"]);
  assert.ok(swaggerSpec.paths["/api/admin/plans/{id}"]);
  assert.ok(swaggerSpec.paths["/api/admin/plans/{planId}/features"]);
  assert.ok(swaggerSpec.paths["/api/admin/tenants"]);
  assert.ok(swaggerSpec.paths["/api/admin/tenants/{id}"]);
  assert.ok(swaggerSpec.paths["/api/admin/users"]);
  assert.ok(swaggerSpec.paths["/api/admin/users/{userId}"]);

  // Check health endpoint
  assert.ok(swaggerSpec.paths["/health"]);

  // Check tenant module endpoints
  assert.ok(swaggerSpec.paths["/api/members"]);
  assert.ok(swaggerSpec.paths["/api/members/{memberId}"]);
  assert.ok(swaggerSpec.paths["/api/projects"]);
  assert.ok(swaggerSpec.paths["/api/projects/{projectId}"]);
  assert.ok(swaggerSpec.paths["/api/projects/{projectId}/tasks"]);
  assert.ok(swaggerSpec.paths["/api/projects/{projectId}/tasks/{taskId}"]);
  assert.ok(swaggerSpec.paths["/api/audit-logs"]);
  assert.ok(swaggerSpec.paths["/api/analytics/overview"]);
});
