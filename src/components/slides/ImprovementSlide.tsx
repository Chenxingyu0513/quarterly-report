"use client";

import { useMemo } from "react";
import ChapterBadge from "@/components/ChapterBadge";
import InsightGrid from "@/components/InsightGrid";
import { useReportData } from "@/data/report-context";
import type { QualityIssue } from "@/data/quality-issues";

function generateActions(issues: QualityIssue[]) {
  const actions: { title: string; desc: string }[] = [];

  // 1. 最集中的问题类型 → 培训重点
  const typeCount = new Map<string, number>();
  for (const i of issues) {
    typeCount.set(i.problemType, (typeCount.get(i.problemType) || 0) + 1);
  }
  const sortedTypes = [...typeCount.entries()].sort((a, b) => b[1] - a[1]);
  if (sortedTypes.length > 0) {
    const [topType, topCount] = sortedTypes[0];
    actions.push({
      title: `针对"${topType}"强化抄表操作规范`,
      desc: `本季"${topType}"出现${topCount}例，建议下一季度将其作为抄表员培训和内部考核的重点项，明确操作标准和进账要求，结合实际逐步提升抄表质量。`,
    });
  }

  // 2. 估数/不解码 → 进账规范
  const estimateRelated = issues.filter((i) =>
    i.description.includes("估数") || i.description.includes("不转") || i.description.includes("不上传") || i.description.includes("不解码"),
  );
  if (estimateRelated.length > 0) {
    actions.push({
      title: "规范进账流程，杜绝估数行为",
      desc: "建议进一步完善进账环节的操作要求，推动抄表员到现场实抄实拍后再进账，对压车、找不到表等情况建立上报机制，持续跟踪整改落实情况。",
    });
  }

  // 3. 长期未开账/找不到表 → 台账管理
  const longTerm = issues.filter((i) =>
    i.description.includes("长期") || i.description.includes("未开账") || i.description.includes("找不到表"),
  );
  if (longTerm.length > 0) {
    actions.push({
      title: "推动防险表台账动态管理",
      desc: "建议联合营业、管网等部门完善防险表和长期未见表的台账管理，探索建立月度自查和异常上报机制，逐步消除水表管理盲区，形成闭环管理。",
    });
  }

  // 4. 翻拍/合规 → 照片真实性
  const falsePhoto = issues.filter((i) =>
    i.description.includes("翻拍") || i.description.includes("合规") || i.description.includes("私自"),
  );
  if (falsePhoto.length > 0) {
    actions.push({
      title: "提升进账照片的真实性和规范性",
      desc: "建议推动抄表员拍摄带有现场特征的水表照片，结合质控抽查和内审机制，逐步建立照片真实性校验流程，纳入后续跟踪管理。",
    });
  }

  return actions;
}

export default function ImprovementSlide() {
  const { includedIssues, aiInsights, printMode } = useReportData();

  // Prefer AI-generated content; fall back to local keyword analysis
  const actions = useMemo(
    () => (aiInsights?.improvements?.length ? aiInsights.improvements : generateActions(includedIssues)),
    [aiInsights, includedIssues],
  );

  return (
    <div className="slide-shell relative">
      <ChapterBadge number="06" title="下一步改进措施" />
      <div className="section-kicker">IMPROVEMENTS</div>
      <h2 className="section-title">让抄表规范落到实处</h2>

      <div className="mt-10">
        <InsightGrid items={actions} printMode={printMode} />
      </div>
    </div>
  );
}
