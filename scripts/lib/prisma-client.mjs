/**
 * Prisma Client 单例（供 Node.js 脚本使用）
 *
 * 用法：
 *   import { getPrisma, closePrisma } from './lib/prisma-client.mjs';
 *   const prisma = getPrisma();
 *   // ... 使用 prisma
 *   await closePrisma();
 */

import "dotenv/config";
import { PrismaClient } from "../../prisma/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

let prisma = null;

export function getPrisma() {
  if (!prisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL 环境变量未设置");
    }
    const adapter = new PrismaPg({ connectionString });
    prisma = new PrismaClient({ adapter });
  }
  return prisma;
}

export async function closePrisma() {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
}
