/**
 * Export customer master data from Oracle and replace data/customer-master.csv
 * only after the new file passes validation.
 *
 * Usage:
 *   npm run sync:customers
 *   npm run check:customers
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(SCRIPT_DIR, "..", "..");
const DATA_DIR = path.join(ROOT, "data");
const ENV_PATH = path.join(ROOT, ".env");
const OUTPUT_PATH = path.join(DATA_DIR, "customer-master.csv");
const TEMP_PATH = path.join(DATA_DIR, ".customer-master.next.csv");
const STATUS_PATH = path.join(DATA_DIR, "customer-master-status.json");
const BACKUP_DIR = path.join(DATA_DIR, "backups", "customer-master");
const REQUIRED_HEADERS = ["注册号", "户名", "客服区", "装表位置"];
const CHECK_ONLY = process.argv.includes("--check");

const SQL = `
  SELECT
    HH AS REGISTRATION_NUMBER,
    BZMC AS CUSTOMER_NAME,
    ZBWZ AS INSTALLATION_ADDRESS,
    CASE YYQY
      WHEN 70 THEN '营业服务西区'
      WHEN 80 THEN '营业服务东区'
    END AS SERVICE_AREA
  FROM DA_YHBK
  WHERE YYQY IN (70, 80)
    AND YHZT != 'XH'
    AND SBGLLB IN ('1', '6')
`;

function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) return {};
  const env = {};
  const lines = fs.readFileSync(ENV_PATH, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  for (const rawLine of lines) {
    const match = rawLine.trim().match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match) env[match[1]] = match[2].trim();
  }
  return env;
}

function escapeCsvField(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseCsvRecords(content) {
  const records = [];
  let fields = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (quoted) {
      if (char === '"' && content[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      fields.push(current);
      current = "";
    } else if (char === "\n") {
      fields.push(current);
      if (fields.some((field) => field.trim())) records.push(fields);
      fields = [];
      current = "";
    } else if (char !== "\r") {
      current += char;
    }
  }
  fields.push(current);
  if (fields.some((field) => field.trim())) records.push(fields);
  return records;
}

function validateCsv(filePath, minimumRows = 1) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在：${filePath}`);
  }
  const content = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const records = parseCsvRecords(content);
  if (records.length < 2) {
    throw new Error("客户主数据没有有效记录");
  }

  const headers = records[0];
  const missingHeaders = REQUIRED_HEADERS.filter((header) => !headers.includes(header));
  if (missingHeaders.length) {
    throw new Error(`缺少必要列：${missingHeaders.join("、")}`);
  }

  const registrationIndex = headers.indexOf("注册号");
  const seen = new Set();
  let duplicateCount = 0;
  let emptyRegistrationCount = 0;
  for (const record of records.slice(1)) {
    const registrationNumber = (record[registrationIndex] || "").trim();
    if (!registrationNumber) {
      emptyRegistrationCount += 1;
      continue;
    }
    if (seen.has(registrationNumber)) duplicateCount += 1;
    seen.add(registrationNumber);
  }

  const recordCount = records.length - 1;
  if (recordCount < minimumRows) {
    throw new Error(`仅导出 ${recordCount} 条，低于安全阈值 ${minimumRows} 条，已拒绝覆盖旧文件`);
  }
  if (emptyRegistrationCount > 0) {
    throw new Error(`存在 ${emptyRegistrationCount} 条空注册号记录，已拒绝覆盖旧文件`);
  }

  return {
    recordCount,
    duplicateCount,
    uniqueRegistrationCount: seen.size,
    sizeBytes: fs.statSync(filePath).size,
    sha256: crypto.createHash("sha256").update(content).digest("hex"),
  };
}

function createBackup() {
  if (!fs.existsSync(OUTPUT_PATH)) return null;
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(BACKUP_DIR, `customer-master-${stamp}.csv`);
  fs.copyFileSync(OUTPUT_PATH, backupPath);

  const backups = fs.readdirSync(BACKUP_DIR)
    .filter((name) => /^customer-master-.*\.csv$/.test(name))
    .sort()
    .reverse();
  for (const staleName of backups.slice(5)) {
    fs.rmSync(path.join(BACKUP_DIR, staleName), { force: true });
  }
  return backupPath;
}

function writeStatus(summary, backupPath = null) {
  const status = {
    updatedAt: new Date().toISOString(),
    source: CHECK_ONLY ? "local-validation" : "oracle",
    file: "data/customer-master.csv",
    recordCount: summary.recordCount,
    uniqueRegistrationCount: summary.uniqueRegistrationCount,
    duplicateCount: summary.duplicateCount,
    sizeBytes: summary.sizeBytes,
    sha256: summary.sha256,
    backup: backupPath ? path.relative(ROOT, backupPath).replaceAll("\\", "/") : null,
  };
  fs.writeFileSync(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`, "utf8");
}

async function exportFromOracle() {
  const env = loadEnv();
  const { ORACLE_USER, ORACLE_PASSWORD, ORACLE_DSN } = env;
  if (!ORACLE_USER || !ORACLE_PASSWORD || !ORACLE_DSN) {
    throw new Error(".env 缺少 ORACLE_USER、ORACLE_PASSWORD 或 ORACLE_DSN");
  }

  const minimumRows = Number(env.CUSTOMER_MASTER_MIN_ROWS || 1000);
  if (!Number.isInteger(minimumRows) || minimumRows < 1) {
    throw new Error("CUSTOMER_MASTER_MIN_ROWS 必须是大于 0 的整数");
  }

  const oracleModule = await import("oracledb");
  const oracledb = oracleModule.default || oracleModule;
  let connection;
  try {
    console.log("正在连接 Oracle...");
    connection = await oracledb.getConnection({
      user: ORACLE_USER,
      password: ORACLE_PASSWORD,
      connectString: ORACLE_DSN,
    });
    console.log("连接成功，正在查询客户基础数据...");
    const result = await connection.execute(SQL, [], {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });
    const rows = result.rows || [];

    fs.mkdirSync(DATA_DIR, { recursive: true });
    const csvLines = [REQUIRED_HEADERS.join(",")];
    for (const row of rows) {
      csvLines.push([
        escapeCsvField(row.REGISTRATION_NUMBER),
        escapeCsvField(row.CUSTOMER_NAME),
        escapeCsvField(row.SERVICE_AREA),
        escapeCsvField(row.INSTALLATION_ADDRESS),
      ].join(","));
    }
    fs.writeFileSync(TEMP_PATH, `\uFEFF${csvLines.join("\r\n")}\r\n`, "utf8");

    const summary = validateCsv(TEMP_PATH, minimumRows);
    const backupPath = createBackup();
    fs.renameSync(TEMP_PATH, OUTPUT_PATH);
    writeStatus(summary, backupPath);

    console.log(`更新完成：${summary.recordCount} 条记录`);
    console.log(`唯一注册号：${summary.uniqueRegistrationCount}，重复注册号：${summary.duplicateCount}`);
    console.log(`保存位置：${OUTPUT_PATH}`);
    if (backupPath) console.log(`旧版备份：${backupPath}`);
  } finally {
    if (connection) await connection.close();
    if (fs.existsSync(TEMP_PATH)) fs.rmSync(TEMP_PATH, { force: true });
  }
}

async function main() {
  if (CHECK_ONLY) {
    const summary = validateCsv(OUTPUT_PATH);
    writeStatus(summary);
    console.log(`校验通过：${summary.recordCount} 条记录`);
    console.log(`唯一注册号：${summary.uniqueRegistrationCount}，重复注册号：${summary.duplicateCount}`);
    console.log(`文件大小：${(summary.sizeBytes / 1024 / 1024).toFixed(2)} MB`);
    return;
  }
  await exportFromOracle();
}

main().catch((error) => {
  if (fs.existsSync(TEMP_PATH)) fs.rmSync(TEMP_PATH, { force: true });
  console.error(`更新失败：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
