/**
 * PostgreSQL 数据库备份脚本
 *
 * 使用 pg_dump 创建压缩备份，保留最近 N 份备份，支持定时备份。
 *
 * Usage:
 *   node scripts/db-backup.mjs              # 创建备份
 *   node scripts/db-backup.mjs --list       # 列出已有备份
 *   node scripts/db-backup.mjs --verify     # 验证最新备份
 *   node scripts/db-backup.mjs --keep 10    # 保留最近 10 份（默认 14）
 */

import { execSync } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(SCRIPT_DIR, "..");
const DOTENV = path.join(ROOT, ".env");
const BACKUP_DIR = path.join(ROOT, "data", "backups", "postgres");
const DEFAULT_KEEP = 14;

// PostgreSQL 工具路径检测
const PG_BIN = (() => {
  const commonPaths = [
    "C:\\Program Files\\PostgreSQL\\16\\bin",
    "C:\\Program Files\\PostgreSQL\\15\\bin",
    "C:\\Program Files\\PostgreSQL\\14\\bin",
  ];
  for (const p of commonPaths) {
    if (fs.existsSync(path.join(p, "pg_dump.exe"))) return p;
  }
  return "";
})();

function pgCmd(cmd) {
  return PG_BIN ? path.join(PG_BIN, cmd) : cmd;
}

// Simple .env loader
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
  if (!m) throw new Error("无法解析 DATABASE_URL，请确认格式为 postgresql://user:pass@host:port/db");
  const user = m[1];
  const password = m[2] || "";
  return { user, password, host: m[3], port: m[4], db: m[5] };
}

function verifyPgDump() {
  try {
    execSync(`${pgCmd("pg_dump")} --version`, { stdio: "pipe" });
  } catch {
    throw new Error("未找到 pg_dump，请确保 PostgreSQL 客户端工具已安装（当前搜索路径: " + (PG_BIN || "PATH") + "）");
  }
}

function listBackups() {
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

function computeHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

async function createBackup() {
  verifyPgDump();

  const env = loadEnv();
  const url = env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL 未在 .env 中设置");

  const info = parsePgUrl(url);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "").replace("T", "_").slice(0, 15);
  const filename = `${timestamp}__${info.db}.dump`;
  const filePath = path.join(BACKUP_DIR, filename);

  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  console.log(`备份数据库: ${info.db}@${info.host}:${info.port}`);
  console.log(`输出文件: ${filePath}`);

  // Set PGPASSWORD for pg_dump
  const childEnv = { ...process.env, PGPASSWORD: info.password };

  // Custom format (-Fc): compressed, supports parallel restore
  execSync(
    `${pgCmd("pg_dump")} -h ${info.host} -p ${info.port} -U ${info.user} -d ${info.db} -Fc -Z 6 --no-owner --no-acl -f "${filePath}"`,
    { env: childEnv, stdio: "pipe", encoding: "utf8" },
  );

  // Verify file was created
  if (!fs.existsSync(filePath)) throw new Error("备份文件未生成");

  const stat = fs.statSync(filePath);
  const hash = await computeHash(filePath);
  const sizeMB = (stat.size / 1024 / 1024).toFixed(2);

  // Write checksum file
  fs.writeFileSync(`${filePath}.sha256`, `${hash}  ${filename}\n`, "utf8");

  // Rotate old backups
  const keep = parseInt(process.env.BACKUP_KEEP || String(DEFAULT_KEEP), 10);
  const allBackups = listBackups();
  for (const backup of allBackups.slice(keep)) {
    const p = path.join(BACKUP_DIR, backup.name);
    fs.rmSync(p, { force: true });
    const shaPath = `${p}.sha256`;
    if (fs.existsSync(shaPath)) fs.rmSync(shaPath, { force: true });
    console.log(`  清理旧备份: ${backup.name}`);
  }

  // Write status
  const status = {
    filename,
    database: info.db,
    host: info.host,
    port: parseInt(info.port),
    sizeBytes: stat.size,
    sizeMB: parseFloat(sizeMB),
    sha256: hash,
    createdAt: new Date().toISOString(),
    kept: keep,
  };
  fs.writeFileSync(path.join(BACKUP_DIR, "latest.json"), JSON.stringify(status, null, 2) + "\n", "utf8");

  console.log(`\n备份完成: ${sizeMB} MB`);
  console.log(`SHA256: ${hash}`);

  return status;
}

async function verifyLatest() {
  const backups = listBackups();
  if (backups.length === 0) {
    console.log("没有找到备份文件");
    return false;
  }

  const latest = backups[0];
  const filePath = path.join(BACKUP_DIR, latest.name);
  console.log(`验证: ${latest.name} (${latest.sizeMB} MB)`);

  // Verify SHA256
  const shaPath = `${filePath}.sha256`;
  if (fs.existsSync(shaPath)) {
    const expected = fs.readFileSync(shaPath, "utf8").trim().split(/\s+/)[0];
    const actual = await computeHash(filePath);
    const hashOk = expected === actual;
    console.log(`  SHA256: ${hashOk ? "✓" : "✗ 不匹配"}`);
    if (!hashOk) return false;
  } else {
    console.log("  SHA256: 无校验文件，跳过");
  }

  // Verify with pg_restore --list (checks archive integrity)
  try {
    const env = loadEnv();
    const url = env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL 未设置");
    const info = parsePgUrl(url);
    const childEnv = { ...process.env, PGPASSWORD: info.password };

    execSync(`${pgCmd("pg_restore")} -l "${filePath}"`, {
      env: childEnv,
      stdio: "pipe",
      encoding: "utf8",
      timeout: 15000,
    });
    console.log("  pg_restore: ✓ 归档完整性通过");
  } catch {
    console.log("  pg_restore: ✗ 归档可能损坏");
    return false;
  }

  return true;
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--list")) {
    const backups = listBackups();
    if (backups.length === 0) {
      console.log("没有找到备份文件");
      return;
    }
    console.log(`备份目录: ${BACKUP_DIR}\n`);
    for (const b of backups) {
      console.log(`${b.name}  ${b.sizeMB.padStart(8)} MB  ${b.mtime.toISOString()}`);
    }
    console.log(`\n共 ${backups.length} 份备份`);
    return;
  }

  if (args.includes("--verify")) {
    const ok = await verifyLatest();
    process.exitCode = ok ? 0 : 1;
    return;
  }

  await createBackup();
}

main().catch((err) => {
  console.error(`备份失败: ${err.message}`);
  process.exitCode = 1;
});
