import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  workstationPrisma?: PrismaClient;
};
let prismaClient = globalForPrisma.workstationPrisma;

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL 环境变量未配置");
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
}

export function getPrisma() {
  prismaClient ??= createPrismaClient();
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.workstationPrisma = prismaClient;
  }
  return prismaClient;
}
