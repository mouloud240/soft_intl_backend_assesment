import { LRUCache } from "lru-cache";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient as TenantPrismaClient } from "../../prisma-tenant/tenant-client-types/client.js";

const cache = new LRUCache<string, TenantPrismaClient>({
  max: 50,
  ttl: 1000 * 60 * 30, // 30 minutes
  dispose: (client) => {
    void client.$disconnect();
  },
});

export function getTenantPrisma(dbUrl: string): TenantPrismaClient {
  let client = cache.get(dbUrl);
  if (!client) {
    const adapter = new PrismaPg({ connectionString: dbUrl });
    client = new TenantPrismaClient({ adapter });
    cache.set(dbUrl, client);
  }
  return client;
}
