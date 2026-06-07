/**
 * 领域知识 domain-knowledge.ts → PostgreSQL 导入脚本
 *
 * 将 src/data/domain-knowledge.ts 中的结构化知识导入到
 * knowledge_categories 和 knowledge_entries 表。
 *
 * Usage:
 *   node scripts/import-knowledge-base.mjs              # 执行导入
 *   node scripts/import-knowledge-base.mjs --dry-run    # 试运行
 *   node scripts/import-knowledge-base.mjs --verify     # 校验一致性
 *   node scripts/import-knowledge-base.mjs --status     # 查看导入状态
 *   node scripts/import-knowledge-base.mjs --truncate   # 清空知识表（重新导入用）
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getPrisma, closePrisma } from "./lib/prisma-client.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(SCRIPT_DIR, "..");
const TS_DATA_DIR = path.join(ROOT, "src", "data");
const STATUS_PATH = path.join(ROOT, "data", "backups", "knowledge-base", "import-status.json");

// ── Categories ────────────────────────────────────────────────

const CATEGORIES = [
  { slug: "department-context", name: "部门职责", description: "部门业务背景、角色职责与工作流程", icon: "building", sortOrder: 1 },
  { slug: "glossary", name: "术语库", description: "抄表质控相关专业术语定义", icon: "book", sortOrder: 2 },
  { slug: "quality-control-project", name: "质控项目", description: "质控项目设置、方法、适用表型与常见结果", icon: "clipboard", sortOrder: 3 },
  { slug: "quality-control-result", name: "质控结果定义", description: "质控结果的风险等级、别名与关联项目", icon: "flag", sortOrder: 4 },
  { slug: "problem-type", name: "问题类型", description: "抄收质量问题类型定义与典型表现", icon: "exclamation", sortOrder: 5 },
  { slug: "water-use-status", name: "用水状态", description: "用水状态分类与常见描述", icon: "droplet", sortOrder: 6 },
  { slug: "estimation-reason", name: "估数原因", description: "估数原因定义与业务确认状态", icon: "calculator", sortOrder: 7 },
  { slug: "estimation-rule", name: "估数规则", description: "估数估算参考规则", icon: "ruler", sortOrder: 8 },
  { slug: "tone-guideline", name: "措辞指南", description: "汇报措辞规范、禁用词与推荐表达", icon: "pen", sortOrder: 9 },
  { slug: "water-volume-status", name: "涉及水量状态", description: "案例涉及水量的量化状态定义", icon: "chart", sortOrder: 10 },
];

// ── Parsers ───────────────────────────────────────────────────

function readSourceFile() {
  const sourcePath = path.join(TS_DATA_DIR, "domain-knowledge.ts");
  if (!fs.existsSync(sourcePath)) throw new Error(`源文件不存在: ${sourcePath}`);
  return fs.readFileSync(sourcePath, "utf8");
}

function parseGlossary(content) {
  const block = content.match(/export const glossary: Record<string, string> = \{([\s\S]*?)\};/);
  if (!block) return [];
  const items = [];
  const lines = block[1].split("\n");
  let pendingKey = null;
  for (const line of lines) {
    // key: "value" on same line
    const m1 = line.match(/^\s{2,}(\S[^:}]+?):\s*"((?:[^"\\]|\\.)*)"\s*,?\s*$/);
    if (m1) {
      items.push({ name: m1[1].trim(), content: m1[2] });
      pendingKey = null;
      continue;
    }
    // key: followed by value on next line
    const m2 = line.match(/^\s{2,}(\S[^:}]+?):\s*$/);
    if (m2) {
      pendingKey = m2[1].trim();
      continue;
    }
    // continuation line: "value",
    if (pendingKey) {
      const m3 = line.match(/^\s{2,}"((?:[^"\\]|\\.)*)"\s*,?\s*$/);
      if (m3) {
        items.push({ name: pendingKey, content: m3[1] });
        pendingKey = null;
      }
    }
  }
  return items;
}

function parseQualityControlResults(content) {
  const block = content.match(/export const qualityControlResultDefinitions: Record<string, QualityControlResultDefinition> = \{([\s\S]*?)\};/);
  if (!block) return [];
  const items = [];
  // Find result( ... ) calls with balanced parens
  const lines = block[1].split("\n");
  let currentKey = null;
  let currentParens = 0;
  let currentBody = "";
  let inCall = false;

  for (const line of lines) {
    // Try to match a key: result( pattern
    if (!inCall) {
      const km = line.match(/^\s{2,}((?:"[^"]+"|\S[^:]+?)):\s*result\s*\(/);
      if (km) {
        currentKey = km[1].replace(/^"|"$/g, "");
        currentBody = line.substring(line.indexOf("result(") + 7); // after result(
        currentParens = 1;
        inCall = true;
        // Check if call ends on this line
        for (const ch of currentBody) {
          if (ch === "(") currentParens++;
          if (ch === ")") currentParens--;
        }
        if (currentParens <= 0) {
          items.push({ name: currentKey, body: currentBody.substring(0, currentBody.lastIndexOf(")")) });
          inCall = false;
        }
        continue;
      }
    } else {
      currentBody += "\n" + line;
      let foundEnd = false;
      let tempParens = currentParens;
      for (const ch of line) {
        if (ch === "(") tempParens++;
        if (ch === ")") tempParens--;
        if (tempParens <= 0) {
          foundEnd = true;
          break;
        }
      }
      if (foundEnd) {
        // Remove trailing ) and comma
        const cleanBody = currentBody.replace(/\)\s*,?\s*$/, "");
        items.push({ name: currentKey, body: cleanBody });
        inCall = false;
        currentKey = null;
        currentBody = "";
        currentParens = 0;
      } else {
        currentParens = tempParens;
      }
    }
  }
  return items;
}

function parseProblemTypes(content) {
  const block = content.match(/export const problemTypeDefinitions: Record[\s\S]*?= \{([\s\S]*?)\};/);
  if (!block) return [];
  const items = [];
  const re = /(\S[^:]+?):\s*\{([^}]+)\},/g;
  let m;
  while ((m = re.exec(block[1])) !== null) {
    const name = m[1].trim();
    const body = m[2];
    const labelM = body.match(/label:\s*"([^"]*)"/);
    const descM = body.match(/description:\s*"([^"]*)"/);
    const behaviorM = body.match(/typicalBehavior:\s*"([^"]*)"/);
    items.push({
      name,
      label: labelM?.[1] || name,
      desc: descM?.[1] || "",
      behavior: behaviorM?.[1] || "",
    });
  }
  return items;
}

function parseWaterUseStatus(content) {
  const items = [];
  const catBlock = content.match(/export const waterUseStatusCategories: Record<string, string> = \{([\s\S]*?)\};/);
  if (catBlock) {
    const re = /(\S[^:]+?):\s*"([^"]*)"/g;
    let m;
    while ((m = re.exec(catBlock[1])) !== null) {
      items.push({ name: m[1].trim(), desc: m[2] });
    }
  }
  const descBlock = content.match(/export const waterUseStatusDescriptions: Record<string, string[]> = \{([\s\S]*?)\};/);
  if (descBlock) {
    const re = /(\S[^:]+?):\s*\[([^\]]*)\]/g;
    let m;
    while ((m = re.exec(descBlock[1])) !== null) {
      const name = m[1].trim();
      const descriptions = m[2].split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
      const existing = items.find((i) => i.name === name);
      if (existing) existing.descriptions = descriptions;
    }
  }
  return items;
}

function parseEstimationReasons(content) {
  const block = content.match(/export const estimationReasonDefinitions: Record[\s\S]*?= \{([\s\S]*?)\};/);
  if (!block) return [];
  const items = [];
  const re = /(\S[^:]+?):\s*\{([^}]+)\},?/g;
  let m;
  while ((m = re.exec(block[1])) !== null) {
    const name = m[1].trim();
    const body = m[2];
    const descM = body.match(/description:\s*"([^"]*)"/);
    const statusM = body.match(/status:\s*"([^"]*)"/);
    const noteM = body.match(/note:\s*"([^"]*)"/);
    items.push({ name, desc: descM?.[1] || "", status: statusM?.[1] || "confirmed", note: noteM?.[1] || null });
  }
  return items;
}

function parseEstimationRules(content) {
  const block = content.match(/export const estimationRules[\s\S]*?= \[([\s\S]*?)\];/);
  if (!block) return [];
  const items = [];
  const re = /\{([^}]+)\}/g;
  let m;
  while ((m = re.exec(block[1])) !== null) {
    const body = m[1];
    const nameM = body.match(/id:\s*"([^"]*)"/);
    const ruleM = body.match(/rule:\s*"([^"]*)"/);
    if (nameM) items.push({ name: nameM[1], rule: ruleM?.[1] || "" });
  }
  return items;
}

function parseToneGuidelines(content) {
  const block = content.match(/export const toneGuidelines[\s\S]*?= \{([\s\S]*?)\};/);
  if (!block) return [];
  const items = [];
  const subjectM = block[1].match(/subject:\s*"([^"]*)"/);
  if (subjectM) items.push({ name: "汇报主体", content: subjectM[1] });
  const forbiddenM = block[1].match(/forbidden:\s*\[([^\]]*)\]/);
  if (forbiddenM) {
    const words = forbiddenM[1].split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
    items.push({ name: "禁用词", content: words.join("、") });
  }
  const recommendedM = block[1].match(/recommended:\s*\[([^\]]*)\]/);
  if (recommendedM) {
    const phrases = recommendedM[1].split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
    items.push({ name: "推荐措辞", content: phrases.join("\n") });
  }
  const checksM = block[1].match(/sentenceChecks:\s*\[([^\]]*)\]/);
  if (checksM) {
    const checks = checksM[1].split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
    items.push({ name: "句式检查", content: checks.join("\n") });
  }
  return items;
}

function parseWaterVolumeStatus(content) {
  const block = content.match(/export const waterVolumeStatusDefinitions: Record[\s\S]*?= \{([\s\S]*?)\};/);
  if (!block) return [];
  const items = [];
  const re = /"([^"]+)":\s*\{([^}]+)\}/g;
  let m;
  while ((m = re.exec(block[1])) !== null) {
    const key = m[1];
    const body = m[2];
    const labelM = body.match(/label:\s*"([^"]*)"/);
    const descM = body.match(/description:\s*"([^"]*)"/);
    items.push({ name: key, label: labelM?.[1] || "", desc: descM?.[1] || "" });
  }
  return items;
}

function parseDepartmentContext(content) {
  const block = content.match(/export const departmentContext[\s\S]*?= \{([\s\S]*?)\};/);
  if (!block) return {};
  const items = {};
  const m1 = block[1].match(/department:\s*"([^"]*)"/);
  const m2 = block[1].match(/role:\s*"([^"]*)"/);
  const m3 = block[1].match(/reportSubject:\s*"([^"]*)"/);
  if (m1) items.department = m1[1];
  if (m2) items.role = m2[1];
  if (m3) items.reportSubject = m3[1];
  return items;
}

// ── Build entries with structuredData ─────────────────────────

function extractArray(str) {
  const m = str.match(/\[([^\]]*)\]/);
  return m ? m[1].split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean) : [];
}

function sanitizeSlugPart(value) {
  return String(value)
    .trim()
    .replace(/[\\/]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildEntries() {
  const content = readSourceFile();
  const entries = {};

  // Department context
  entries["department-context"] = (() => {
    const ctx = parseDepartmentContext(content);
    const duties = [...content.matchAll(/duties:\s*\[([\s\S]*?)\]/g)].map((b) =>
      [...b[1].matchAll(/"([^"]*)"/g)].map((m) => m[1])
    ).flat();
    return [
      {
        slug: "dept-overview",
        name: "部门概况",
        content: `部门: ${ctx.department || ""}。职责: ${ctx.role || ""}。汇报主题: ${ctx.reportSubject || ""}`,
        structuredData: ctx,
        sortOrder: 1,
      },
      {
        slug: "dept-duties",
        name: "部门职责列表",
        content: duties.map((d, i) => `${i + 1}. ${d}`).join("\n"),
        structuredData: { duties },
        sortOrder: 2,
      },
    ];
  })();

  // Glossary
  entries["glossary"] = parseGlossary(content).map((item, i) => ({
    slug: `glossary-${item.name}`,
    name: item.name,
    content: item.content,
    structuredData: { type: "glossary" },
    sortOrder: i + 1,
  }));

  // Quality control projects
  entries["quality-control-project"] = [];
  // Parse projects more carefully from the file
  const projectBlocks = [];
  const projectContent = content.match(/export const qualityControlProjects: Record<string, QualityControlProjectDefinition> = \{([\s\S]*?)\};/);
  if (projectContent) {
    const block = projectContent[1];
    const lines = block.split("\n");
    let currentKey = null;
    let currentBody = "";
    let depth = 0;

    for (const line of lines) {
      const keyMatch = line.match(/^\s{2}(\S[^:]+?):\s*(confirmed|pending)\s*\(\s*$/);
      if (keyMatch) {
        if (currentKey) projectBlocks.push({ key: currentKey, body: currentBody });
        currentKey = keyMatch[1].trim();
        currentBody = keyMatch[0];
        depth = 1;
        continue;
      }
      if (currentKey) {
        currentBody += "\n" + line;
        // Count parens to find end
        for (const ch of line) {
          if (ch === "(") depth++;
          if (ch === ")") depth--;
        }
        if (depth <= 0) {
          projectBlocks.push({ key: currentKey, body: currentBody });
          currentKey = null;
          currentBody = "";
          depth = 0;
        }
      }
    }
  }

  for (const { key, body } of projectBlocks) {
    const lines = body.replace(/\n/g, " ");
    const isConfirmed = body.includes("confirmed(") && !body.includes("pending(");

    // Get method and result arrays from the right positions
    const arrays = [];
    let temp = lines;
    for (let i = 0; i < 5; i++) {
      const idx = temp.indexOf("[");
      if (idx === -1) break;
      const endIdx = temp.indexOf("]", idx);
      if (endIdx === -1) break;
      arrays.push(temp.substring(idx, endIdx + 1));
      temp = temp.substring(endIdx + 1);
    }

    // Extract string fields between quotes
    const fields = [];
    const fieldRe = /"([^"]*)"/g;
    let fm;
    while ((fm = fieldRe.exec(body)) !== null) {
      fields.push(fm[1]);
    }

    // Build structured data based on field positions
    const sd = { type: "quality-control-project", isConfirmed };
    if (fields.length >= 1) sd.category = fields[0];
    if (fields.length >= 2) sd.meterManagementType = fields[1];
    if (fields.length >= 3) sd.definition = fields[2];

    // Methods (from first array)
    if (arrays.length >= 1) sd.methods = extractArray(arrays[0]);
    // Results (from last array)
    if (arrays.length >= 2) sd.results = extractArray(arrays[arrays.length - 1]);

    entries["quality-control-project"].push({
      slug: `project-${key}`,
      name: key,
      content: sd.definition || "",
      structuredData: sd,
      sortOrder: entries["quality-control-project"].length + 1,
    });
  }

  // Quality control results
  entries["quality-control-result"] = [];
  const results = parseQualityControlResults(content);
  for (const { name: key, body } of results) {
    const flat = body.replace(/\n/g, " ");
    const fields = [];
    const fRe = /"([^"]*)"/g;
    let fm2;
    while ((fm2 = fRe.exec(flat)) !== null) fields.push(fm2[1]);

    // Find all arrays in the body
    const arrays = [];
    let temp = flat;
    for (let i = 0; i < 5; i++) {
      const idx = temp.indexOf("[");
      if (idx === -1) break;
      const endIdx = temp.indexOf("]", idx);
      if (endIdx === -1) break;
      arrays.push(temp.substring(idx, endIdx + 1));
      temp = temp.substring(endIdx + 1);
    }

    let riskLevel = null;
    const levelM = flat.match(/"(low|medium|high)"/);
    if (levelM) riskLevel = levelM[1];

    // relatedProjects is first array, description is first un-keyed string
    // aliases is last array if there are 3+ arrays, or second array
    let relatedProjects = [];
    let aliases = [];
    if (arrays.length >= 1) relatedProjects = extractArray(arrays[0]);
    if (arrays.length >= 3) aliases = extractArray(arrays[arrays.length - 1]);
    else if (arrays.length >= 2 && !levelM) aliases = extractArray(arrays[1]);

    entries["quality-control-result"].push({
      slug: `result-${key}`,
      name: key,
      content: fields.length >= 2 ? fields[1] : "",
      structuredData: {
        type: "quality-control-result",
        relatedProjects,
        riskLevel,
        aliases,
      },
      riskLevel,
      sortOrder: entries["quality-control-result"].length + 1,
    });
  }

  // Problem types
  entries["problem-type"] = parseProblemTypes(content).map((item, i) => ({
    slug: `problem-${sanitizeSlugPart(item.name)}`,
    name: item.label,
    content: item.desc,
    structuredData: {
      type: "problem-type",
      originalKey: item.name,
      typicalBehavior: item.behavior,
    },
    sortOrder: i + 1,
  }));

  // Water use status
  entries["water-use-status"] = parseWaterUseStatus(content).map((item, i) => ({
    slug: `wus-${item.name}`,
    name: item.name,
    content: item.desc || "",
    structuredData: {
      type: "water-use-status",
      descriptions: item.descriptions || [],
    },
    sortOrder: i + 1,
  }));

  // Estimation reasons
  entries["estimation-reason"] = parseEstimationReasons(content).map((item, i) => ({
    slug: `est-reason-${item.name}`,
    name: item.name,
    content: item.desc,
    structuredData: {
      type: "estimation-reason",
      methodStatus: item.status,
      note: item.note,
    },
    sortOrder: i + 1,
  }));

  // Estimation rules
  entries["estimation-rule"] = parseEstimationRules(content).map((item, i) => ({
    slug: `est-rule-${item.name}`,
    name: item.name,
    content: item.rule,
    structuredData: { type: "estimation-rule" },
    sortOrder: i + 1,
  }));

  // Tone guidelines
  entries["tone-guideline"] = parseToneGuidelines(content).map((item, i) => ({
    slug: `tone-${item.name}`,
    name: item.name,
    content: item.content,
    structuredData: { type: "tone-guideline" },
    sortOrder: i + 1,
  }));

  // Water volume status
  entries["water-volume-status"] = parseWaterVolumeStatus(content).map((item, i) => ({
    slug: `wvs-${item.name}`,
    name: item.label,
    content: item.desc,
    structuredData: { type: "water-volume-status", originalKey: item.name },
    sortOrder: i + 1,
  }));

  return entries;
}

// ── Import ────────────────────────────────────────────────────

async function importKnowledgeBase(dryRun = false) {
  console.log("解析 domain-knowledge.ts...");
  const allEntries = buildEntries();

  let totalCategories = 0;
  let totalEntries = 0;
  const perCategory = {};

  if (dryRun) {
    console.log("\n[DRY RUN] 将要导入:\n");
    for (const cat of CATEGORIES) {
      const items = allEntries[cat.slug] || [];
      totalCategories++;
      totalEntries += items.length;
      perCategory[cat.name] = items.length;
      console.log(`  ${cat.name} (${cat.slug}): ${items.length} 条`);
      if (items.length > 0) {
        console.log(`    示例: ${items.slice(0, 3).map((i) => i.name).join(", ")}`);
        if (items.length > 3) console.log(`    ... 以及 ${items.length - 3} 条其他`);
      }
    }
    console.log(`\n总计: ${totalCategories} 分类, ${totalEntries} 条目`);
    return { categories: totalCategories, entries: totalEntries, perCategory };
  }

  const prisma = getPrisma();
  const stats = { categories: 0, entries: 0, perCategory: {} };

  // Upsert categories
  for (const cat of CATEGORIES) {
    await prisma.knowledgeCategory.upsert({
      where: { slug: cat.slug },
      create: cat,
      update: { name: cat.name, description: cat.description, icon: cat.icon, sortOrder: cat.sortOrder },
    });
    stats.categories++;
  }

  // Upsert entries
  for (const cat of CATEGORIES) {
    const items = allEntries[cat.slug] || [];
    let catCount = 0;
    const category = await prisma.knowledgeCategory.findUnique({ where: { slug: cat.slug } });
    if (!category) continue;

    for (const item of items) {
      try {
        await prisma.knowledgeEntry.upsert({
          where: { slug: item.slug },
          create: {
            ...item,
            categoryId: category.id,
            status: "published",
            version: 1,
          },
          update: {
            name: item.name,
            content: item.content,
            aliases: item.aliases || [],
            structuredData: item.structuredData,
            riskLevel: item.riskLevel || null,
            sortOrder: item.sortOrder,
          },
        });
        catCount++;
        stats.entries++;
      } catch (err) {
        console.error(`  导入失败: ${item.slug}: ${err.message}`);
      }
    }
    stats.perCategory[cat.name] = catCount;
    console.log(`  ${cat.name}: ${catCount} 条导入完成`);
  }

  // Save status
  const statusDir = path.dirname(STATUS_PATH);
  fs.mkdirSync(statusDir, { recursive: true });
  fs.writeFileSync(STATUS_PATH, JSON.stringify({
    importedAt: new Date().toISOString(),
    stats,
    source: "domain-knowledge.ts",
  }, null, 2) + "\n", "utf8");

  return stats;
}

async function verify() {
  const prisma = getPrisma();

  const categoryCount = await prisma.knowledgeCategory.count();
  const entryCount = await prisma.knowledgeEntry.count();
  const byCategory = await prisma.knowledgeEntry.groupBy({
    by: ["categoryId"],
    _count: true,
  });

  const categories = await prisma.knowledgeCategory.findMany({ orderBy: { sortOrder: "asc" } });
  const catMap = {};
  for (const c of categories) catMap[c.id] = c.name;

  console.log("=== 知识库一致性校验 ===\n");
  console.log(`分类数: ${categoryCount}`);
  console.log(`总条目: ${entryCount}\n`);
  console.log("按分类:");
  for (const bc of byCategory) {
    const name = catMap[bc.categoryId] || bc.categoryId;
    console.log(`  ${name}: ${bc._count} 条`);
  }

  // Check published status
  const published = await prisma.knowledgeEntry.count({ where: { status: "published" } });
  const nonPublished = await prisma.knowledgeEntry.count({ where: { status: { not: "published" } } });
  console.log(`\n已发布: ${published}`);
  console.log(`非发布: ${nonPublished}`);

  // Sample
  const samples = await prisma.knowledgeEntry.findMany({
    take: 3,
    orderBy: { createdAt: "desc" },
    include: { category: true },
  });
  if (samples.length > 0) {
    console.log("\n最近导入示例:");
    for (const s of samples) {
      console.log(`  [${s.category.name}] ${s.name}: ${s.content.substring(0, 60)}...`);
    }
  }

  return { categoryCount, entryCount };
}

async function truncate() {
  const prisma = getPrisma();
  console.log("清空知识表...");
  await prisma.knowledgeEntry.deleteMany({});
  await prisma.knowledgeCategory.deleteMany({});
  console.log("已清空");
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--verify")) {
    await verify();
    return;
  }

  if (args.includes("--status")) {
    if (fs.existsSync(STATUS_PATH)) {
      const status = JSON.parse(fs.readFileSync(STATUS_PATH, "utf8"));
      console.log("=== 知识库导入状态 ===\n");
      console.log(`导入时间: ${status.importedAt}`);
      console.log(`分类数: ${status.stats.categories}`);
      console.log(`总条目: ${status.stats.entries}`);
      if (status.stats.perCategory) {
        console.log("\n按分类:");
        for (const [name, count] of Object.entries(status.stats.perCategory)) {
          console.log(`  ${name}: ${count}`);
        }
      }
    } else {
      console.log("无导入状态记录");
    }
    return;
  }

  if (args.includes("--truncate")) {
    await truncate();
    return;
  }

  const dryRun = args.includes("--dry-run");
  console.log(dryRun ? "=== 试运行（不写入数据库）===\n" : "=== 导入知识库 ===\n");

  const stats = await importKnowledgeBase(dryRun);

  if (!dryRun) {
    console.log(`\n导入完成: ${stats.categories} 分类, ${stats.entries} 条目`);
  }

  await closePrisma();
}

main().catch(async (err) => {
  console.error(`导入失败: ${err.message}`);
  await closePrisma();
  process.exitCode = 1;
});
