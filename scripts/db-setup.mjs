/**
 * PostgreSQL 数据库初始化设置
 *
 * - 创建最小权限应用程序数据库用户
 * - 仅授予必要权限（CRUD 权限，无 DDL）
 *
 * Usage:
 *   node scripts/db-setup.mjs              # 交互式创建设置 SQL
 *   node scripts/db-setup.mjs --apply      # 直接执行
 *   node scripts/db-setup.mjs --sql-only   # 仅打印 SQL
 */

import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(SCRIPT_DIR, "..");
const DOTENV = path.join(ROOT, ".env");

function loadEnv() {
  if (!fs.existsSync(DOTENV)) return {};
  const content = fs.readFileSync(DOTENV, "utf8").replace(/^﻿/, "");
  const env = {};
  for (const line of content.split(/\r?\n/)) {
    const m = line.trim().match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  return env;
}

function parsePgUrl(url) {
  const m = url.match(/postgresql:\/\/([^:]+)(?::([^@]+))?@([^:]+):(\d+)\/(.+)/);
  if (!m) throw new Error("无法解析 DATABASE_URL");
  return { user: m[1], password: m[2], host: m[3], port: m[4], db: m[5] };
}

function generateSetupSql(dbName, appUser, appPassword) {
  return [
    `-- ============================================`,
    `-- 数据库: ${dbName}`,
    `-- 应用用户: ${appUser}`,
    `-- 生成时间: ${new Date().toISOString()}`,
    `-- ============================================`,
    ``,
    `-- 创建应用角色（如不存在）`,
    `DO $$`,
    `BEGIN`,
    `  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${appUser}') THEN`,
    `    CREATE ROLE ${appUser} WITH LOGIN PASSWORD '${appPassword}' NOBYPASSRLS;`,
    `  END IF;`,
    `END$$;`,
    ``,
    `-- 赋予数据库连接权限`,
    `GRANT CONNECT ON DATABASE ${dbName} TO ${appUser};`,
    ``,
    `-- 赋予 schema 使用权限`,
    `GRANT USAGE ON SCHEMA public TO ${appUser};`,
    ``,
    `-- 为现有表授予 CRUD 权限`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${appUser};`,
    ``,
    `-- 为未来创建的表自动授予权限`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${appUser};`,
    ``,
    `-- 为序列授予使用权限（自增主键）`,
    `GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ${appUser};`,
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO ${appUser};`,
    ``,
    `-- 注意: 应用用户无 CREATE/DROP/ALTER 权限`,
    `-- DDL 需要通过管理员用户或 CI 工具执行`,
  ].join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const env = loadEnv();
  const url = env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL 未在 .env 中设置");

  const info = parsePgUrl(url);
  const dbName = info.db;

  // 默认应用用户命名: quarterly_app
  const appUser = env.DB_APP_USER || "quarterly_app";
  const appPassword = env.DB_APP_PASSWORD || (() => {
    // Generate a random 24-char password
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let pwd = "";
    for (let i = 0; i < 24; i++) {
      pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    return pwd;
  })();

  const sql = generateSetupSql(dbName, appUser, appPassword);

  if (args.includes("--sql-only")) {
    console.log(sql);
    return;
  }

  if (args.includes("--apply")) {
    const superUser = env.DB_SUPER_USER || "postgres";
    const superPassword = env.DB_SUPER_PASSWORD || info.password;

    // We need to connect as superuser to create roles
    const childEnv = { ...process.env, PGPASSWORD: superPassword };

    // Check if we can connect
    try {
      execSync(`psql -h ${info.host} -p ${info.port} -U ${superUser} -d postgres -c "SELECT 1;"`, {
        env: childEnv,
        stdio: "pipe",
        timeout: 5000,
      });
    } catch {
      throw new Error(`无法以 ${superUser} 连接到 ${info.host}:${info.port}，请检查密码`);
    }

    // Execute setup SQL
    execSync(
      `psql -h ${info.host} -p ${info.port} -U ${superUser} -d ${dbName} -c "${sql.replace(/"/g, '\\"').replace(/\n/g, " ")}"`,
      { env: childEnv, stdio: "pipe" },
    );

    console.log(`应用用户 ${appUser} 设置完成`);
    console.log(`密码: ${appPassword}`);
    console.log(`\n请在 .env 中添加以下行使用该账号:`);
    console.log(`DB_APP_USER=${appUser}`);
    console.log(`DB_APP_PASSWORD=${appPassword}`);
    return;
  }

  // Default: print instructions
  console.log("=== 最小权限应用用户设置 ===\n");
  console.log(`此工具将创建应用数据库用户 ${appUser}。\n`);
  console.log("用法:");
  console.log("  --apply      直接执行设置");
  console.log("  --sql-only   仅输出 SQL");
  console.log("\n注意事项:");
  console.log("  1. --apply 需要连接为 superuser");
  console.log("  2. 在 .env 中设置 DB_SUPER_USER / DB_SUPER_PASSWORD");
  console.log("  3. 应用用户只有 CRUD 权限，无 DDL 权限\n");
  console.log("--- SQL 预览 ---\n");
  console.log(sql);
}

main().catch((err) => {
  console.error(`设置失败: ${err.message}`);
  process.exitCode = 1;
});
