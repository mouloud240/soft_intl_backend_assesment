import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient as TenantPrismaClient } from "../../prisma-tenant/tenant-client-types/client.js";

export interface TenantInfo {
  id: string;
  name: string;
  slug: string;
  planId: string;
}

export interface TenantContext {
  tenant: TenantInfo;
  tenantPrisma: TenantPrismaClient;
  enabledFeatures: Set<string>;
}

export const tenantContext = new AsyncLocalStorage<TenantContext>();

export function tenantCtx(): TenantContext {
  const store = tenantContext.getStore();
  if (!store) {
    throw new Error("TenantContext accessed outside of active tenant request lifecycle");
  }
  return store;
}
