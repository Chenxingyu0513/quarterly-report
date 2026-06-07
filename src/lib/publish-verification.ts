import "server-only";
import fs from "fs";
import path from "path";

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

  if (files.length === 0 || expectedImages === 0) {
    results.push({ name: "images_present", passed: false, severity: "error", message: "发布快照没有有效图片" });
  } else {
    results.push({
      name: "images_present",
      passed: true,
      severity: "warning",
      message: `${files.length} 个图片文件`,
    });
  }

  if (files.length !== expectedImages) {
    results.push({
      name: "image_reference_count",
      passed: false,
      severity: "error",
      message: `图片文件 ${files.length} 个，与报告引用 ${expectedImages} 个不一致`,
    });
  } else if (expectedImages > 0) {
    results.push({
      name: "image_reference_count",
      passed: true,
      severity: "warning",
      message: `图片文件与报告引用一致（${expectedImages} 个）`,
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
