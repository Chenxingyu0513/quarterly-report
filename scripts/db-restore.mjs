/**
 * PostgreSQL 数据库恢复脚本
 *
 * 从备份文件恢复到数据库。
 *
 * Usage:
 *   node scripts/db-restore.mjs                          # 恢复最新备份
 *   node scripts/db-restore.mjs --file <filename.dump>   # 恢复指定备份
 *   node scripts/db-restore.mjs --list                   # 列出可恢复的备份
 *   node scripts/db-restore.mjs --dry-run                # 仅显示将要恢复的内容
 */

import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(SCRIPT_DIR, "..");
const DOTENV = path.join(ROOT, ".env");
const BACKUP_DIR = path.join(ROOT, "data", "backups", "postgres");

const PG_BIN = (() => {
  const commonPaths = [
    "C:\\Program Files\\PostgreSQL\\16\\bin",
    "C:\\Program Files\\PostgreSQL\\15\\bin",
    "C:\\Program Files\\PostgreSQL\\14\\bin",
  ];
  for (const p of commonPaths) {
    if (fs.existsSync(path.join(p, "pg_restore.exe"))) return p;
  }
  return "";
})();

function pgCmd(cmd) {
  return PG_BIN ? path.join(PG_BIN, cmd) : cmd;
}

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
  const user = m[1];
  const password = m[2] || "";
  return { user, password, host: m[3], port: m[4], db: m[5] };
}

function list() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs.readdirSync(BACKUP_DIR)
    .filter((f) => /^\d{8}_\d{6}__.*\.dump$/.test(f))
    .sort()
    .reverse()
    .map((name) => {
      const p = path.join(BACKUP_DIR, name);
      const stat = fs.statSync(p);
      return { name, size: stat.size, sizeMB: (stat.size / 1024 / 1024).toFixed(2), mtime: stat.mtime };
    });
}

async function restore() {
  const env = loadEnv();
  const url = env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL 未在 .env 中设置");

  const info = parsePgUrl(url);
  const args = process.argv.slice(2);

  let backupFile;

  if (args.includes("--list")) {
    const backups = list();
    if (backups.length === 0) {
      console.log("没有找到备份文件");
      return;
    }
    console.log("可恢复的备份:\n");
    for (const b of backups) {
      console.log(`  ${b.name}  ${b.sizeMB.padStart(8)} MB  ${b.mtime.toISOString()}`);
    }
    return;
  }

  const fileIndex = args.indexOf("--file");
  if (fileIndex >= 0 && args[fileIndex + 1]) {
    backupFile = path.join(BACKUP_DIR, args[fileIndex + 1]);
    if (!fs.existsSync(backupFile)) {
      throw new Error(`备份文件不存在: ${backupFile}`);
    }
  } else {
    const backups = list();
    if (backups.length === 0) throw new Error("没有找到备份文件");
    backupFile = path.join(BACKUP_DIR, backups[0].name);
  }

  const isDryRun = args.includes("--dry-run");
  if (isDryRun) {
    console.log(`[DRY RUN] 将要恢复: ${path.basename(backupFile)}`);
    console.log(`  目标数据库: ${info.db}@${info.host}:${info.port}`);
    // Show archive content
    const childEnv = { ...process.env, PGPASSWORD: info.password };
    const content = execSync(`${pgCmd("pg_restore")} -l "${backupFile}"`, {
      env: childEnv,
      encoding: "utf8",
      timeout: 15000,
    });
    const tables = content.split("\n").filter((l) => l.includes("TABLE ")).map((l) => l.trim());
    console.log(`  包含表: ${tables.length} 张`);
    for (const t of tables.slice(0, 20)) {
      console.log(`    ${t}`);
    }
    if (tables.length > 20) console.log(`    ... 以及 ${tables.length - 20} 张其他表`);
    return;
  }

  console.log(`\n!!! 恢复将覆盖现有数据库 ${info.db}@${info.host}:${info.port}`);
  console.log(`    备份文件: ${path.basename(backupFile)}`);
  console.log("    建议先手动备份当前数据库。\n");

  // Confirm in interactive mode
  if (process.stdin.isTTY && !args.includes("--force")) {
    console.log("输入 YES 继续恢复:");
    const input = fs.readFileSync(0, "utf8").trim();
    if (input !== "YES") {
      console.log("已取消恢复");
      return;
    }
  }

  const childEnv = { ...process.env, PGPASSWORD: info.password };

  // First, terminate existing connections and drop/recreate
  console.log("1/3 断开现有连接...");
  execSync(
    `${pgCmd("psql")} -h ${info.host} -p ${info.port} -U ${info.user} -d postgres -c "SELECT pg_terminate_backend(pg_stat_activity.pid) FROM pg_stat_activity WHERE pg_stat_activity.datname = '${info.db}' AND pid <> pg_backend_pid();"`,
    { env: childEnv, stdio: "pipe" },
  );

  console.log("2/3 重建数据库...");
  execSync(`${pgCmd("dropdb")} -h ${info.host} -p ${info.port} -U ${info.user} --if-exists "${info.db}"`, {
    env: childEnv,
    stdio: "pipe",
  });
  execSync(`${pgCmd("createdb")} -h ${info.host} -p ${info.port} -U ${info.user} "${info.db}"`, {
    env: childEnv,
    stdio: "pipe",
  });

  console.log("3/3 恢复数据...");
  execSync(`${pgCmd("pg_restore")} -h ${info.host} -p ${info.port} -U ${info.user} -d ${info.db} --no-owner --no-acl -j 4 "${backupFile}"`, {
    env: childEnv,
    stdio: "pipe",
    timeout: 300000,
  });

  // Verify
  const tableCount = execSync(
    `${pgCmd("psql")} -h ${info.host} -p ${info.port} -U ${info.user} -d ${info.db} -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';"`,
    { env: childEnv, encoding: "utf8" },
  ).trim();
  console.log(`恢复完成。public 表数量: ${tableCount}`);
}

restore().catch((err) => {
  console.error(`恢复失败: ${err.message}`);
  process.exitCode = 1;
});
