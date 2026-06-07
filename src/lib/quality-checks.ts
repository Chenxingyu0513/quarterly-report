import "server-only";

export interface QualityCheckResult {
  check: string;
  passed: boolean;
  severity: "error" | "warning";
  message: string;
}

export interface QualityReport {
  passed: boolean;
  checks: QualityCheckResult[];
  summary: string;
}

// ── Forbidden Wording ──────────────────────────────────────

const FORBIDDEN_PATTERNS: { pattern: RegExp; message: string }[] = [
  { pattern: /由[^。；]{0,8}(客服区|营业服务区|质控)/, message: "不得将本部门表述为问题责任主体" },
  { pattern: /客服区[^。；]{0,16}(安装|验收|计量|设备整改)/, message: "客服区不承担安装/验收/计量设备责任" },
  { pattern: /质控[^。；]{0,16}(安装|验收|计量|设备整改)/, message: "质控部门不承担安装/验收/计量设备责任" },
  { pattern: /严厉|严肃处理|追究责任|处罚|罚款/, message: "避免惩罚性表述，使用建设性语言" },
  { pattern: /必须[^。；]{0,8}(整改|执行|落实)/, message: "\"必须\"语气过强，建议使用\"建议\"或\"需\"" },
  { pattern: /所有[^。；]{0,12}都/, message: "避免绝对化表述" },
  { pattern: /从未|始终|一直[^。；]{0,6}没有/, message: "避免绝对化表述" },
];

export function checkForbiddenWording(text: string): QualityCheckResult[] {
  const results: QualityCheckResult[] = [];
  for (const rule of FORBIDDEN_PATTERNS) {
    const match = text.match(rule.pattern);
    if (match) {
      results.push({
        check: "forbidden_wording",
        passed: false,
        severity: "error",
        message: `${rule.message}（匹配：${match[0]}）`,
      });
    }
  }
  if (results.length === 0) {
    results.push({
      check: "forbidden_wording",
      passed: true,
      severity: "warning",
      message: "未发现禁用措辞",
    });
  }
  return results;
}

// ── Count Consistency ──────────────────────────────────────

export function checkCountConsistency(
  rootCauses: unknown[],
  improvements: unknown[],
  caseCount: number,
): QualityCheckResult[] {
  const results: QualityCheckResult[] = [];

  if (rootCauses.length !== improvements.length) {
    results.push({
      check: "count_consistency",
      passed: false,
      severity: "error",
      message: `共性问题(${rootCauses.length}条)与改进措施(${improvements.length}条)数量不一致`,
    });
  }

  if (rootCauses.length < 2) {
    results.push({
      check: "count_consistency",
      passed: false,
      severity: "error",
      message: `共性问题仅${rootCauses.length}条，不足以覆盖${caseCount}个案例的分析`,
    });
  }

  if (rootCauses.length > 10) {
    results.push({
      check: "count_consistency",
      passed: false,
      severity: "warning",
      message: `共性问题达${rootCauses.length}条，建议精简至 2~6 条`,
    });
  }

  if (results.length === 0) {
    results.push({
      check: "count_consistency",
      passed: true,
      severity: "warning",
      message: `条目数量合理：共性问题${rootCauses.length}条 / 改进措施${improvements.length}条`,
    });
  }

  return results;
}

// ── Duplicate Content ──────────────────────────────────────

export function checkDuplicateContent(
  items: { title: string; desc: string }[],
  groupName: string,
): QualityCheckResult[] {
  const results: QualityCheckResult[] = [];

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const titleSimilar = similarity(items[i].title, items[j].title) > 0.6;
      const descSimilar = similarity(items[i].desc, items[j].desc) > 0.6;

      if (titleSimilar && descSimilar) {
        results.push({
          check: "duplicate_content",
          passed: false,
          severity: "error",
          message: `${groupName}第${i + 1}条与第${j + 1}条内容高度相似`,
        });
      } else if (titleSimilar) {
        results.push({
          check: "duplicate_content",
          passed: false,
          severity: "warning",
          message: `${groupName}第${i + 1}条与第${j + 1}条标题相似`,
        });
      }
    }
  }

  if (results.length === 0) {
    results.push({
      check: "duplicate_content",
      passed: true,
      severity: "warning",
      message: `${groupName}未发现重复内容`,
    });
  }

  return results;
}

export function checkImprovementDepartmentNaming(
  improvements: { title: string; desc: string }[],
): QualityCheckResult[] {
  const match = improvements.find((item) => /计量部门/.test(`${item.title}。${item.desc}`));
  if (match) {
    return [{
      check: "improvement_department_naming",
      passed: false,
      severity: "error",
      message: "下一步改进措施不得直接使用具体部门名称，请使用“相关专业部门”或“按职责转办”",
    }];
  }
  return [{
    check: "improvement_department_naming",
    passed: true,
    severity: "warning",
    message: "下一步改进措施未使用具体部门名称",
  }];
}

function similarity(a: string, b: string): number {
  const setA = new Set(a);
  const setB = new Set(b);
  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return union.size === 0 ? 0 : intersection.size / union.size;
}

// ── Run All Checks ─────────────────────────────────────────

export interface InsightsPayload {
  rootCauses: { title: string; desc: string }[];
  improvements: { title: string; desc: string }[];
}

export function runAllQualityChecks(
  insights: InsightsPayload,
  context: { caseCount?: number; generationContext?: string },
): QualityReport {
  const text = [...insights.rootCauses, ...insights.improvements]
    .map((item) => `${item.title}。${item.desc}`)
    .join("\n");

  const allChecks: QualityCheckResult[] = [
    ...checkForbiddenWording(text),
    ...checkCountConsistency(insights.rootCauses, insights.improvements, context.caseCount ?? 0),
    ...checkDuplicateContent(insights.rootCauses, "共性问题"),
    ...checkDuplicateContent(insights.improvements, "改进措施"),
    ...checkImprovementDepartmentNaming(insights.improvements),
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
      ? `质检通过（${allChecks.filter((c) => c.passed).length}/${allChecks.length} 项检查通过）`
      : `质检未通过：${parts.join("，")}`,
  };
}
