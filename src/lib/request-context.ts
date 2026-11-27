import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient as TenantPrismaClient } from "../../prisma-tenant/tenant-client-types/client.js";

export interface RequestUser {
  id: string;
  role: "SUPER_ADMIN" | "TENANT_ADMIN" | "TENANT_USER";
  tenantId?: string | null;
}

export interface RequestTenant {
  id: string;
  name: string;
  slug: string;
  planId: string;
}

export interface RequestContext {
  user: RequestUser;
  tenantPrisma?: TenantPrismaClient;
  tenant?: RequestTenant;
  enabledFeatures?: Set<string>;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export function ctx(): RequestContext {
  const store = requestContext.getStore();
  if (!store) {
    throw new Error("RequestContext accessed outside of active request lifecycle");
  }
  return store;
}
