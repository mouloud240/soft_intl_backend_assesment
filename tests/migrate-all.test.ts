import test from "node:test";
import assert from "node:assert/strict";
import {
  redactDbUrl,
  normalizeDbTarget,
  runWithConcurrency,
} from "../prisma-tenant/migrate-all.js";

test("redactDbUrl hides password and preserves host/database", () => {
  const url = "postgresql://myuser:secretpassword@localhost:5432/tenant_acme?schema=public";
  const redacted = redactDbUrl(url);
  assert.equal(redacted, "myuser@localhost:5432/tenant_acme");
  assert.ok(!redacted.includes("secretpassword"));

  const invalid = redactDbUrl("not-a-valid-url");
  assert.equal(invalid, "[invalid-url]");
});

test("normalizeDbTarget correctly compares database hosts and names", () => {
  const url1 = "postgresql://user:pass1@db.host.com:5432/mydb?schema=public";
  const url2 = "postgresql://diffuser:pass2@db.host.com:5432/mydb?sslmode=require";
  const url3 = "postgresql://user:pass1@db.host.com:5432/otherdb";

  assert.equal(normalizeDbTarget(url1), normalizeDbTarget(url2));
  assert.notEqual(normalizeDbTarget(url1), normalizeDbTarget(url3));
  assert.equal(normalizeDbTarget("bad-url"), null);
});

test("runWithConcurrency respects concurrency limits and preserves order", async () => {
  const items = [10, 20, 30, 40, 50];
  let activeWorkers = 0;
  let maxSeenWorkers = 0;

  const results = await runWithConcurrency(items, 2, async (item) => {
    activeWorkers++;
    if (activeWorkers > maxSeenWorkers) {
      maxSeenWorkers = activeWorkers;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
    activeWorkers--;
    return item * 2;
  });

  assert.deepEqual(results, [20, 40, 60, 80, 100]);
  assert.ok(maxSeenWorkers <= 2, `max active workers was ${maxSeenWorkers}, expected <= 2`);
});
