import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultRepoRoot = path.resolve(__dirname, "../..");

export interface MigrationExecutionResult {
  success: boolean;
  durationMs: number;
  output: string;
}

/**
 * Executes `prisma migrate deploy` against a target tenant database URL.
 */
export function executePrismaMigrate(
  dbUrl: string,
  rootPath: string = defaultRepoRoot
): Promise<MigrationExecutionResult> {
  const start = Date.now();

  const localPrisma = path.resolve(
    rootPath,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "prisma.cmd" : "prisma"
  );
  const prismaBin = fs.existsSync(localPrisma) ? localPrisma : "npx";
  const prismaArgs =
    prismaBin === "npx"
      ? ["prisma", "migrate", "deploy", "--config", "./prisma-tenant/prisma.config.ts"]
      : ["migrate", "deploy", "--config", "./prisma-tenant/prisma.config.ts"];

  return new Promise((resolve) => {
    // Child process inherits process.env with TENANT_DATABASE_URL overridden.
    // prisma-tenant/prisma.config.ts resolves env("TENANT_DATABASE_URL") correctly
    // because dotenv does not overwrite already-set process.env variables.
    const child = spawn(prismaBin, prismaArgs, {
      cwd: rootPath,
      env: {
        ...process.env,
        TENANT_DATABASE_URL: dbUrl,
      },
      shell: process.platform === "win32" && prismaBin !== "npx",
    });

    let stdout = "";
    let stderr = "";

    child.stdout?.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (err) => {
      resolve({
        success: false,
        durationMs: Date.now() - start,
        output: err.message,
      });
    });

    child.on("close", (code) => {
      const durationMs = Date.now() - start;
      if (code === 0) {
        const lines = stdout.trim().split("\n").filter((l) => l.trim().length > 0);
        const lastLine = lines.pop() || "Migrations up to date";
        resolve({
          success: true,
          durationMs,
          output: lastLine.replace(/^Prisma Migrate\s*/i, "").trim(),
        });
      } else {
        const fullErr = (stderr || stdout).trim();
        const firstLine =
          fullErr.split("\n").find((l) => l.trim().length > 0) || `Exit code ${code}`;
        resolve({
          success: false,
          durationMs,
          output: firstLine,
        });
      }
    });
  });
}

/**
 * Runs pending tenant migrations, throwing an error if migration fails.
 */
export async function runTenantMigration(
  dbUrl: string,
  rootPath: string = defaultRepoRoot
): Promise<MigrationExecutionResult> {
  const result = await executePrismaMigrate(dbUrl, rootPath);
  if (!result.success) {
    throw new Error(`Tenant migration failed: ${result.output}`);
  }
  return result;
}
