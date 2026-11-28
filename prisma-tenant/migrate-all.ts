import "dotenv/config";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../prisma-control/control-client-types/client.js";

interface TenantRecord {
  id: string;
  name: string;
  slug: string;
  dbUrl: string;
  isActive: boolean;
}

interface MigrationResult {
  slug: string;
  name: string;
  isActive: boolean;
  dbUrl: string;
  status: "SUCCESS" | "FAILED" | "SKIPPED";
  durationMs?: number;
  message: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

export function redactDbUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const hostAndPort = parsed.host;
    const dbName = parsed.pathname.replace(/^\//, "");
    const user = parsed.username ? `${parsed.username}@` : "";
    return `${user}${hostAndPort}/${dbName}`;
  } catch {
    return "[invalid-url]";
  }
}

export function normalizeDbTarget(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    return `${u.host}${u.pathname}`;
  } catch {
    return null;
  }
}

export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let currentIndex = 0;

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (currentIndex < items.length) {
        const idx = currentIndex++;
        results[idx] = await fn(items[idx]);
      }
    }
  );

  await Promise.all(workers);
  return results;
}

import {
  executePrismaMigrate,
  type MigrationExecutionResult,
} from "../src/lib/tenant-migrator.js";

export { executePrismaMigrate };

function printHelp() {
  console.log(`
Usage:
  tsx prisma-tenant/migrate-all.ts [options]
  pnpm deploy:tenants [options]

Options:
  --dry-run          Preview tenant targets and database hosts without applying migrations
  --slug <slug>      Filter execution to specific tenant slug (repeatable or comma-separated)
  --concurrency <N>  Max concurrent tenant migrations (default: 4)
  -h, --help         Show this help message
`);
}

async function main() {
  let flags;
  try {
    const parsed = parseArgs({
      args: process.argv.slice(2),
      options: {
        "dry-run": { type: "boolean", default: false },
        slug: { type: "string", multiple: true },
        concurrency: { type: "string", default: "4" },
        help: { type: "boolean", short: "h", default: false },
      },
      allowPositionals: false,
    });
    flags = parsed.values;
  } catch (err: unknown) {
    console.error(`Argument error: ${err instanceof Error ? err.message : String(err)}`);
    printHelp();
    process.exit(1);
  }

  if (flags.help) {
    printHelp();
    process.exit(0);
  }

  const isDryRun = Boolean(flags["dry-run"]);
  const concurrency = Math.max(1, parseInt(flags.concurrency || "4", 10) || 4);
  const targetSlugs = flags.slug
    ? flags.slug
        .flatMap((s) => s.split(","))
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : [];

  const controlDbUrl = process.env.CONTROL_DATABASE_URL;
  if (!controlDbUrl) {
    console.error("FATAL: CONTROL_DATABASE_URL is not set.");
    process.exit(1);
  }

  console.log("==================================================");
  console.log("Tenant Migration Runner");
  console.log("==================================================");
  console.log(`Control DB:    ${redactDbUrl(controlDbUrl)}`);
  console.log(`Mode:          ${isDryRun ? "DRY RUN (no changes)" : "DEPLOY"}`);
  console.log(`Concurrency:   ${concurrency}`);
  if (targetSlugs.length > 0) {
    console.log(`Filter Slugs:  ${targetSlugs.join(", ")}`);
  }
  console.log("--------------------------------------------------");

  // Construct minimal control-plane Prisma client (no JWT secrets required)
  const adapter = new PrismaPg({ connectionString: controlDbUrl });
  const controlPrisma = new PrismaClient({ adapter });

  let tenants: TenantRecord[] = [];
  try {
    tenants = await controlPrisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        dbUrl: true,
        isActive: true,
      },
      orderBy: { slug: "asc" },
    });
  } catch (err) {
    console.error("Failed to query tenants from control plane database:", err);
    await controlPrisma.$disconnect();
    process.exit(1);
  } finally {
    await controlPrisma.$disconnect();
  }

  if (tenants.length === 0) {
    console.log("No tenants found in control plane.");
    process.exit(0);
  }

  // Filter if slugs specified
  let selectedTenants = tenants;
  if (targetSlugs.length > 0) {
    selectedTenants = tenants.filter((t) => targetSlugs.includes(t.slug.toLowerCase()));
    const foundSet = new Set(selectedTenants.map((t) => t.slug.toLowerCase()));
    for (const slug of targetSlugs) {
      if (!foundSet.has(slug)) {
        console.warn(`[WARN] Requested slug "${slug}" not found in control plane database.`);
      }
    }
  }

  if (selectedTenants.length === 0) {
    console.log("No matching tenants found for migration.");
    process.exit(0);
  }

  // GUARDRAIL: Check that no tenant dbUrl matches CONTROL_DATABASE_URL
  const controlTarget = normalizeDbTarget(controlDbUrl);
  for (const tenant of selectedTenants) {
    if (!tenant.dbUrl || !tenant.dbUrl.trim()) continue;
    const isDirectMatch = tenant.dbUrl.trim() === controlDbUrl.trim();
    const tenantTarget = normalizeDbTarget(tenant.dbUrl);
    const isTargetMatch = controlTarget && tenantTarget && controlTarget === tenantTarget;

    if (isDirectMatch || isTargetMatch) {
      console.error(
        `FATAL GUARDRAIL ERROR: Tenant "${tenant.slug}" has dbUrl matching CONTROL_DATABASE_URL!`
      );
      console.error(`Tenant URL:  ${redactDbUrl(tenant.dbUrl)}`);
      console.error(`Control URL: ${redactDbUrl(controlDbUrl)}`);
      console.error("Aborting immediately to prevent tenant DDL from polluting the control plane.");
      process.exit(1);
    }
  }

  // If dry-run, output targets and exit
  if (isDryRun) {
    console.log(`Found ${selectedTenants.length} tenant(s) targeted for migration:\n`);
    for (const t of selectedTenants) {
      const state = t.isActive ? "ACTIVE" : "SUSPENDED";
      const dbDisplay = t.dbUrl ? redactDbUrl(t.dbUrl) : "(empty dbUrl)";
      console.log(` - [${state.padEnd(9)}] ${t.slug.padEnd(16)} -> ${dbDisplay}`);
    }
    console.log("\nDry run completed successfully. No migrations were applied.");
    process.exit(0);
  }

  // Group / Dedupe by dbUrl so identical connection strings are not migrated concurrently
  const validDbUrlTargets = new Map<string, TenantRecord[]>();
  const results: MigrationResult[] = [];

  for (const tenant of selectedTenants) {
    if (!tenant.dbUrl || !tenant.dbUrl.trim()) {
      results.push({
        slug: tenant.slug,
        name: tenant.name,
        isActive: tenant.isActive,
        dbUrl: "",
        status: "SKIPPED",
        message: "dbUrl is empty",
      });
      continue;
    }

    const trimmedUrl = tenant.dbUrl.trim();
    const existing = validDbUrlTargets.get(trimmedUrl);
    if (existing) {
      existing.push(tenant);
    } else {
      validDbUrlTargets.set(trimmedUrl, [tenant]);
    }
  }

  console.log(
    `Starting migration of ${validDbUrlTargets.size} unique database target(s) across ${selectedTenants.length} tenant(s)...`
  );

  const uniqueTargets = Array.from(validDbUrlTargets.entries());

  await runWithConcurrency(uniqueTargets, concurrency, async ([dbUrl, associatedTenants]) => {
    const slugList = associatedTenants.map((t) => t.slug).join(", ");
    console.log(`[START] Migrating DB for tenant(s) [${slugList}] (${redactDbUrl(dbUrl)})...`);

    let executionRes: { success: boolean; durationMs: number; output: string };
    try {
      executionRes = await executePrismaMigrate(dbUrl);
    } catch (err) {
      executionRes = {
        success: false,
        durationMs: 0,
        output: err instanceof Error ? err.message : String(err),
      };
    }

    const status = executionRes.success ? "SUCCESS" : "FAILED";
    const logPrefix = executionRes.success ? "[DONE] " : "[FAIL] ";
    console.log(
      `${logPrefix} [${slugList}] in ${executionRes.durationMs}ms - ${executionRes.output}`
    );

    for (let i = 0; i < associatedTenants.length; i++) {
      const t = associatedTenants[i];
      const note =
        i > 0
          ? `${executionRes.output} (shared with ${associatedTenants[0].slug})`
          : executionRes.output;

      results.push({
        slug: t.slug,
        name: t.name,
        isActive: t.isActive,
        dbUrl: t.dbUrl,
        status,
        durationMs: executionRes.durationMs,
        message: note,
      });
    }
  });

  // Print Summary Table
  console.log("\n==================================================");
  console.log("Migration Summary");
  console.log("==================================================");
  console.table(
    results.map((r) => ({
      Tenant: r.slug,
      Status: r.isActive ? "ACTIVE" : "SUSPENDED",
      Result: r.status,
      Duration: r.durationMs !== undefined ? `${r.durationMs}ms` : "-",
      Database: redactDbUrl(r.dbUrl),
      Details: r.message,
    }))
  );

  const failCount = results.filter((r) => r.status === "FAILED").length;
  const successCount = results.filter((r) => r.status === "SUCCESS").length;
  const skipCount = results.filter((r) => r.status === "SKIPPED").length;

  console.log(
    `Finished: ${successCount} succeeded, ${failCount} failed, ${skipCount} skipped.`
  );

  if (failCount > 0) {
    console.error(`\nError: ${failCount} tenant database migration(s) failed.`);
    process.exit(1);
  }

  process.exit(0);
}

// Only auto-run if directly executed
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error("Unhandled exception in migrate-all runner:", err);
    process.exit(1);
  });
}
