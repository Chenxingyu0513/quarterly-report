/**
 * 从 Oracle 导出客户基础信息到 data/customer-master.csv
 *
 * 用法：npm run sync:customers
 *
 * 前提：
 * 1. 在公司内网环境中运行（家里电脑无法连接 Oracle）
 * 2. 在 .env 中配置 ORACLE_USER、ORACLE_PASSWORD、ORACLE_DSN
 * 3. 需要安装 oracledb：npm install oracledb
 *
 * 环境变量：
 *   ORACLE_USER      - Oracle 用户名
 *   ORACLE_PASSWORD  - Oracle 密码
 *   ORACLE_DSN       - Oracle 连接字符串，如 192.168.1.100:1521/orcl
 *
 * 注意：真实 .env 不要提交到版本库，不要贴到聊天中。
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const ENV_PATH = path.join(ROOT, ".env");
const OUTPUT_PATH = path.join(ROOT, "data", "customer-master.csv");

// 加载 .env
function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) {
    console.error("错误：未找到 .env 文件。请先创建 .env 并填入 Oracle 配置。");
    process.exit(1);
  }
  const lines = fs.readFileSync(ENV_PATH, "utf-8").replace(/^\uFEFF/, "").split("\n");
  const env = {};
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const match = line.match(/^([A-Z_]+)=(.+)$/);
    if (match) env[match[1]] = match[2].trim();
  }
  return env;
}

// CSV 转义：处理逗号、换行、双引号
function escapeCsvField(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes("\n") || str.includes('"') || str.includes("\r")) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

const SQL = `
  SELECT HH AS 注册号,
         BZMC AS 户名,
         ZBWZ AS 装表位置,
         CASE YYQY
           WHEN 70 THEN '营业服务西区'
           WHEN 80 THEN '营业服务东区'
         END AS 客服区
  FROM DA_YHBK
  WHERE YYQY IN (70, 80)
    AND YHZT != 'XH'
    AND SBGLLB IN ('1', '6')
`;

async function main() {
  const env = loadEnv();
  const { ORACLE_USER, ORACLE_PASSWORD, ORACLE_DSN } = env;

  if (!ORACLE_USER || !ORACLE_PASSWORD || !ORACLE_DSN) {
    console.error("错误：.env 中缺少 ORACLE_USER、ORACLE_PASSWORD 或 ORACLE_DSN。");
    console.error("此脚本需要在公司内网环境中运行。");
    process.exit(1);
  }

  // 动态导入 oracledb，未安装时给出提示
  let oracledb;
  try {
    const oracleModule = await import("oracledb");
    oracledb = oracleModule.default || oracleModule;
  } catch {
    console.error("错误：未安装 oracledb 模块。请运行：npm install oracledb");
    console.error("注意：oracledb 需要 Oracle Instant Client，仅公司内网环境可用。");
    process.exit(1);
  }

  console.log("正在连接 Oracle...");
  let connection;
  try {
    connection = await oracledb.getConnection({
      user: ORACLE_USER,
      password: ORACLE_PASSWORD,
      connectString: ORACLE_DSN,
    });
  } catch (err) {
    console.error(`连接 Oracle 失败：${err.message}`);
    console.error("请检查 .env 中的 ORACLE_DSN 是否正确，以及是否在公司内网环境中。");
    process.exit(1);
  }

  console.log("已连接 Oracle，正在查询客户数据...");
  let result;
  try {
    result = await connection.execute(SQL, [], { outFormat: oracledb.OUT_FORMAT_OBJECT });
  } catch (err) {
    console.error(`查询失败：${err.message}`);
    await connection.close();
    process.exit(1);
  } finally {
    await connection.close();
  }

  const rows = result.rows || [];
  console.log(`查询到 ${rows.length} 条客户记录`);

  if (rows.length === 0) {
    console.warn("警告：查询结果为空，请检查 SQL 条件或数据库连接。");
  }

  // 确保 data 目录存在
  const dataDir = path.join(ROOT, "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // 写入 CSV
  const header = "注册号,户名,客服区,装表位置";
  const csvLines = [header];
  for (const row of rows) {
    const line = [
      escapeCsvField(row["注册号"]),
      escapeCsvField(row["户名"]),
      escapeCsvField(row["客服区"]),
      escapeCsvField(row["装表位置"]),
    ].join(",");
    csvLines.push(line);
  }

  fs.writeFileSync(OUTPUT_PATH, csvLines.join("\n") + "\n", "utf-8");
  console.log(`已导出: ${OUTPUT_PATH}`);
  console.log(`共 ${rows.length} 条记录`);

  // 统计各区数量
  const areaCounts = {};
  for (const row of rows) {
    const area = row["客服区"] || "未知";
    areaCounts[area] = (areaCounts[area] || 0) + 1;
  }
  console.log("");
  console.log("=== 导出摘要 ===");
  for (const [area, count] of Object.entries(areaCounts)) {
    console.log(`${area}：${count} 条`);
  }
}

main().catch((err) => {
  console.error("导出失败:", err.message);
  process.exit(1);
});
