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

  // Check health endpoint
  assert.ok(swaggerSpec.paths["/health"]);
});
