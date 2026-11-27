import { PrismaClient } from "../../prisma-control/control-client-types/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../config/env.js";

const adapter = new PrismaPg({
  connectionString: env.CONTROL_DATABASE_URL,
});

const getControlPrisma = () =>
  new PrismaClient({
    adapter,
  });

const globalForControlPrisma = global as unknown as {
  controlPrisma: ReturnType<typeof getControlPrisma>;
};

export const controlPrisma =
  globalForControlPrisma.controlPrisma || getControlPrisma();

if (env.NODE_ENV !== "production") {
  globalForControlPrisma.controlPrisma = controlPrisma;
}
