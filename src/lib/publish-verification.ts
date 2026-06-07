import "server-only";
import fs from "fs";
import path from "path";
import { calculateReportStats } from "./report-stats";

export interface AcceptanceCheck {
  name: string;
  passed: boolean;
  severity: "error" | "warning";
  message: string;
}

export interface AcceptanceReport {
  passed: boolean;
  checks: AcceptanceCheck[];
  summary: string;
}

function countImages(publishedDir: string): AcceptanceCheck[] {
  const results: AcceptanceCheck[] = [];
  const imagesDir = path.join(/* turbopackIgnore: true */ publishedDir, "images");
  const reportJsonPath = path.join(/* turbopackIgnore: true */ publishedDir, "report.json");

  if (!fs.existsSync(imagesDir)) {
    return [{
      name: "images_exist",
      passed: false,
      severity: "error",
      message: "图片目录不存在",
    }];
  }

  const files = fs.readdirSync(imagesDir).filter((f) => fs.statSync(path.join(imagesDir, f)).isFile());
  const emptyFiles = files.filter((f) => fs.statSync(path.join(imagesDir, f)).size === 0);
  let expectedImages = 0;

  try {
    const report = JSON.parse(fs.readFileSync(reportJsonPath, "utf-8"));
    expectedImages = (report.includedIssues || []).reduce(
      (sum: number, issue: { photos?: unknown[] }) =>
        sum + (Array.isArray(issue.photos) ? issue.photos.length : 0),
      0,
    );
  } catch {
    results.push({
      name: "image_reference_count",
      passed: false,
      severity: "error",
      message: "无法读取图片引用数量",
    });
  }

  // Extract unique referenced filenames from all photo URLs
  const uniqueRefs = new Set<string>();
  if (expectedImages > 0 && fs.existsSync(reportJsonPath)) {
    try {
      const report = JSON.parse(fs.readFileSync(reportJsonPath, "utf-8"));
      for (const issue of report.includedIssues || []) {
        for (const photoUrl of (Array.isArray(issue.photos) ? issue.photos : [])) {
          const match = /[^/]+$/.exec(String(photoUrl));
          if (match) uniqueRefs.add(match[0]);
        }
      }
    } catch { /* ignore */ }
  }
  const uniqueCount = uniqueRefs.size;
  const dedupCount = Math.max(0, expectedImages - uniqueCount);

  // Verify every referenced filename exists and is non-empty
  const missingFiles: string[] = [];
  for (const refFilename of uniqueRefs) {
    const filePath = path.join(imagesDir, refFilename);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
      missingFiles.push(refFilename);
    }
  }

  // Check for orphan files (in images/ but not referenced by any photo URL)
  const orphans = files.filter((f) => !uniqueRefs.has(path.basename(f)));

  if (uniqueCount === 0) {
    results.push({ name: "images_present", passed: false, severity: "error", message: "无图片引用" });
  } else {
    results.push({
      name: "images_present",
      passed: true,
      severity: "warning",
      message: `引用 ${expectedImages} 个，唯一图片 ${uniqueCount} 个，去重 ${dedupCount} 个`,
    });
  }

  if (missingFiles.length > 0) {
    results.push({
      name: "image_reference_count",
      passed: false,
      severity: "error",
      message: `缺失 ${missingFiles.length} 个图片: ${missingFiles.join(", ")}`,
    });
  } else if (orphans.length > 0) {
    results.push({
      name: "image_reference_count",
      passed: false,
      severity: "error",
      message: `${orphans.length} 个孤立图片文件未被引用`,
    });
  } else if (uniqueCount > 0) {
    results.push({
      name: "image_reference_count",
      passed: true,
      severity: "warning",
      message: `引用 ${expectedImages} / 唯一 ${uniqueCount} / 去重 ${dedupCount}`,
    });
  }

  if (emptyFiles.length > 0) {
    results.push({
      name: "images_no_empty",
      passed: false,
      severity: "error",
      message: `${emptyFiles.length} 个空图片文件`,
    });
  } else {
    results.push({ name: "images_no_empty", passed: true, severity: "warning", message: "无空图片文件" });
  }

  return results;
}

function verifyPageCount(publishedDir: string): AcceptanceCheck[] {
  const pdfPath = path.join(/* turbopackIgnore: true */ publishedDir, "report.pdf");
  if (!fs.existsSync(pdfPath)) {
    return [{
      name: "pdf_exists",
      passed: false,
      severity: "error",
      message: "PDF 文件不存在",
    }];
  }

  const stat = fs.statSync(pdfPath);
  return [{
    name: "pdf_exists",
    passed: true,
    severity: "error",
    message: `PDF 文件存在（${(stat.size / 1024).toFixed(0)} KB）`,
  }];
}

function verifyContentIntegrity(publishedDir: string): AcceptanceCheck[] {
  const results: AcceptanceCheck[] = [];
  const reportJsonPath = path.join(/* turbopackIgnore: true */ publishedDir, "report.json");
  const aiJsonPath = path.join(/* turbopackIgnore: true */ publishedDir, "ai-insights.json");
  const metaPath = path.join(/* turbopackIgnore: true */ publishedDir, "meta.json");

  for (const [label, filePath] of [["report.json", reportJsonPath], ["ai-insights.json", aiJsonPath], ["meta.json", metaPath]] as const) {
    if (!fs.existsSync(filePath)) {
      results.push({ name: `${label}_exists`, passed: false, severity: "error", message: `${label} 缺失` });
      continue;
    }
    try {
      const content = fs.readFileSync(filePath, "utf-8");
      JSON.parse(content);
      results.push({ name: `${label}_valid`, passed: true, severity: "warning", message: `${label} 格式正确` });
    } catch {
      results.push({ name: `${label}_valid`, passed: false, severity: "error", message: `${label} 不是有效 JSON` });
    }
  }

  // Data consistency: stats match actual data
  try {
    if (fs.existsSync(reportJsonPath) && fs.existsSync(metaPath)) {
      const report = JSON.parse(fs.readFileSync(reportJsonPath, "utf-8"));
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));

      if (meta.stats?.total !== report.includedIssues?.length) {
        results.push({
          name: "count_consistency",
          passed: false,
          severity: "error",
          message: `meta.json 案例数(${meta.stats?.total}) 与 report.json 案例数(${report.includedIssues?.length}) 不一致`,
        });
      } else {
        results.push({ name: "count_consistency", passed: true, severity: "warning", message: "案例数一致" });
      }

      const calculatedStats = calculateReportStats(report.includedIssues || []);
      const categoryKeys = [
        "quantifiedIssues",
        "unquantifiedIssues",
        "noWaterImpact",
      ] as const;
      const missingCategory = categoryKeys.find(
        (key) => typeof report.stats?.[key] !== "number" || !Number.isFinite(report.stats[key]),
      );

      if (missingCategory) {
        results.push({
          name: "water_status_stats",
          passed: false,
          severity: "error",
          message: `report.json 缺少有效统计字段 ${missingCategory}`,
        });
      } else {
        const mismatchedCategory = categoryKeys.find(
          (key) => report.stats[key] !== calculatedStats[key],
        );
        const categoryTotal = categoryKeys.reduce(
          (sum, key) => sum + report.stats[key],
          0,
        );

        if (mismatchedCategory || categoryTotal !== calculatedStats.totalIssues) {
          results.push({
            name: "water_status_stats",
            passed: false,
            severity: "error",
            message: "水量状态统计与案例明细不一致",
          });
        } else {
          results.push({
            name: "water_status_stats",
            passed: true,
            severity: "warning",
            message: `水量状态统计一致（${calculatedStats.quantifiedIssues}/${calculatedStats.unquantifiedIssues}/${calculatedStats.noWaterImpact}）`,
          });
        }
      }
    }
  } catch {
    results.push({ name: "count_consistency", passed: false, severity: "error", message: "无法验证数据一致性" });
  }

  return results;
}

function verifyAiContent(publishedDir: string): AcceptanceCheck[] {
  const results: AcceptanceCheck[] = [];
  const aiPath = path.join(/* turbopackIgnore: true */ publishedDir, "ai-insights.json");

  if (!fs.existsSync(aiPath)) {
    results.push({ name: "ai_content_exists", passed: false, severity: "error", message: "AI 内容缺失" });
    return results;
  }

  try {
    const ai = JSON.parse(fs.readFileSync(aiPath, "utf-8"));
    const rootCauses = ai.rootCauses || [];
    const improvements = ai.improvements || [];

    if (rootCauses.length === 0) {
      results.push({ name: "ai_root_causes", passed: false, severity: "error", message: "共性问题归纳为空" });
    } else {
      results.push({ name: "ai_root_causes", passed: true, severity: "warning", message: `${rootCauses.length} 条共性问题` });
    }

    if (improvements.length === 0) {
      results.push({ name: "ai_improvements", passed: false, severity: "error", message: "改进措施为空" });
    } else {
      results.push({ name: "ai_improvements", passed: true, severity: "warning", message: `${improvements.length} 条改进措施` });
    }

    if (rootCauses.length !== improvements.length) {
      results.push({ name: "ai_count_match", passed: false, severity: "error", message: "共性问题与改进措施数量不一致" });
    } else if (rootCauses.length > 0) {
      results.push({ name: "ai_count_match", passed: true, severity: "warning", message: "AI 条目数量一致" });
    }
  } catch {
    results.push({ name: "ai_content_valid", passed: false, severity: "error", message: "AI 内容解析失败" });
  }

  return results;
}

export async function runAcceptanceChecks(publishedDir: string): Promise<AcceptanceReport> {
  const allChecks: AcceptanceCheck[] = [
    ...verifyPageCount(publishedDir),
    ...countImages(publishedDir),
    ...verifyContentIntegrity(publishedDir),
    ...verifyAiContent(publishedDir),
  ];

  const errors = allChecks.filter((c) => !c.passed && c.severity === "error");
  const warnings = allChecks.filter((c) => !c.passed && c.severity === "warning");
  const passed = errors.length === 0;

  const parts: string[] = [];
  if (errors.length > 0) parts.push(`${errors.length} 项错误`);
  if (warnings.length > 0) parts.push(`${warnings.length} 项警告`);

  return {
    passed,
    checks: allChecks,
    summary: passed
      ? `验收通过（${allChecks.filter((c) => c.passed).length}/${allChecks.length} 项检查通过）`
      : `验收未通过：${parts.join("，")}`,
  };
}
