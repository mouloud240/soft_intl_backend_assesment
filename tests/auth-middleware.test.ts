import test from "node:test";
import assert from "node:assert/strict";
import { signAccessToken, verifyAccessToken, signRefreshToken, verifyRefreshToken, getRefreshTokenExpiry } from "../src/utils/jwt.js";
import { authenticate } from "../src/middleware/authenticate.js";
import { requireRole } from "../src/middleware/require-role.js";
import { requireFeature } from "../src/middleware/require-feature.js";
import { tenantContext } from "../src/lib/tenant-context.js";
import { ApiError } from "../src/utils/api-error.js";
import type { Request, Response, NextFunction } from "express";

test("JWT utils: sign and verify access token", () => {
  const payload = { id: "user-123", role: "TENANT_USER" as const, tenantId: "tenant-456" };
  const token = signAccessToken(payload);
  const decoded = verifyAccessToken(token);

  assert.equal(decoded.id, payload.id);
  assert.equal(decoded.role, payload.role);
  assert.equal(decoded.tenantId, payload.tenantId);
});

test("JWT utils: sign and verify refresh token", () => {
  const payload = { jti: "token-jti-789", userId: "user-123" };
  const token = signRefreshToken(payload);
  const decoded = verifyRefreshToken(token);

  assert.equal(decoded.jti, payload.jti);
  assert.equal(decoded.userId, payload.userId);
});

test("JWT utils: getRefreshTokenExpiry returns future date", () => {
  const expiry = getRefreshTokenExpiry();
  assert.ok(expiry.getTime() > Date.now());
});

test("authenticate middleware: succeeds with valid Bearer token", () => {
  const token = signAccessToken({ id: "user-1", role: "SUPER_ADMIN" });
  const req = {
    headers: {
      authorization: `Bearer ${token}`,
    },
  } as unknown as Request;

  let nextCalled = false;
  const next: NextFunction = () => {
    nextCalled = true;
  };

  authenticate(req, {} as Response, next);

  assert.ok(nextCalled);
  assert.equal(req.user?.id, "user-1");
  assert.equal(req.user?.role, "SUPER_ADMIN");
});

test("authenticate middleware: throws 401 when header missing", () => {
  const req = { headers: {} } as Request;
  assert.throws(
    () => authenticate(req, {} as Response, () => {}),
    (err: unknown) => err instanceof ApiError && err.statusCode === 401
  );
});

test("requireRole middleware: allows permitted role and forbids unpermitted role", () => {
  const reqAllowed = { user: { id: "1", role: "SUPER_ADMIN" } } as Request;
  let nextCalled = false;
  requireRole("SUPER_ADMIN", "TENANT_ADMIN")(reqAllowed, {} as Response, () => {
    nextCalled = true;
  });
  assert.ok(nextCalled);

  const reqForbidden = { user: { id: "2", role: "TENANT_USER" } } as Request;
  assert.throws(
    () => requireRole("SUPER_ADMIN", "TENANT_ADMIN")(reqForbidden, {} as Response, () => {}),
    (err: unknown) => err instanceof ApiError && err.statusCode === 403
  );
});

test("requireFeature middleware: allows enabled feature and forbids disabled", () => {
  const mockTenantContext = {
    tenant: { id: "t1", name: "Tenant 1", slug: "t1", planId: "p1" },
    tenantPrisma: {} as any,
    enabledFeatures: new Set(["audit_logs", "analytics"]),
  };

  tenantContext.run(mockTenantContext, () => {
    let nextCalled = false;
    requireFeature("audit_logs")({} as Request, {} as Response, () => {
      nextCalled = true;
    });
    assert.ok(nextCalled);

    assert.throws(
      () => requireFeature("custom_branding")({} as Request, {} as Response, () => {}),
      (err: unknown) => err instanceof ApiError && err.statusCode === 403
    );
  });
});
