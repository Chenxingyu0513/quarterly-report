"use client";

import { useMemo } from "react";
import ChapterBadge from "@/components/ChapterBadge";
import InsightGrid from "@/components/InsightGrid";
import { useReportData } from "@/data/report-context";
import { problemTypeDefinitions } from "@/data/domain-knowledge";
import type { QualityIssue } from "@/data/quality-issues";

function analyzeCommonIssues(issues: QualityIssue[]) {
  const points: { title: string; desc: string }[] = [];

  // 1. 最集中的问题类型
  const typeCount = new Map<string, number>();
  for (const i of issues) {
    typeCount.set(i.problemType, (typeCount.get(i.problemType) || 0) + 1);
  }
  const sortedTypes = [...typeCount.entries()].sort((a, b) => b[1] - a[1]);
  if (sortedTypes.length > 0) {
    const [topType, topCount] = sortedTypes[0];
    const def = problemTypeDefinitions[topType];
    const examples = issues.filter((i) => i.problemType === topType).slice(0, 2);
    points.push({
      title: `"${topType}"问题最突出（${topCount} 例）`,
      desc: `本季"${topType}"出现${topCount}例，例如${examples.map((e) => `${e.customerName}（${e.description.slice(0, 25)}…）`).join("、")}。${def ? def.description : "说明抄表员在该环节的操作规范性不足。"}`,
    });
  }

  // 2. 估数/不解码/不上传类
  const estimateRelated = issues.filter((i) =>
    i.description.includes("估数") || i.description.includes("不转") || i.description.includes("不上传") || i.description.includes("不解码"),
  );
  if (estimateRelated.length > 0) {
    const hasDecode = issues.filter((i) => i.description.includes("不解码") || i.description.includes("不上传"));
    const hasEstimate = issues.filter((i) => i.description.includes("估数"));
    const parts: string[] = [];
    if (hasEstimate.length > 0) parts.push(`${hasEstimate.length}例估数进账`);
    if (hasDecode.length > 0) parts.push(`${hasDecode.length}例远传数据异常未解码`);
    points.push({
      title: `${estimateRelated.length} 例抄表数据不实`,
      desc: `${parts.join("、")}。抄表员在现场未实际读取水表指数就估数进账，或发现远传水表数据异常后未到现场解码核实，导致进账水量与实际用水量不符。`,
    });
  }

  // 3. 长期未开账/找不到表
  const longTerm = issues.filter((i) =>
    i.description.includes("长期") || i.description.includes("未开账") || i.description.includes("找不到表"),
  );
  if (longTerm.length > 0) {
    const noOpen = issues.filter((i) => i.description.includes("未开账"));
    const noFind = issues.filter((i) => i.description.includes("找不到表"));
    const details: string[] = [];
    if (noOpen.length > 0) details.push(`${noOpen.length}例防险表长期未开账`);
    if (noFind.length > 0) details.push(`${noFind.length}例长期找不到表`);
    points.push({
      title: `${longTerm.length} 例异常状态衔接不清`,
      desc: `${details.join("、")}。从客服区和质控侧看，现场异常被发现后，事实记录、转办对象和反馈结果缺少连续留痕；安装、验收及计量技术判断应由计量部门处理。`,
    });
  }

  // 4. 翻拍/合规性
  const falsePhoto = issues.filter((i) =>
    i.description.includes("翻拍") || i.description.includes("合规") || i.description.includes("私自"),
  );
  if (falsePhoto.length > 0) {
    const fanpai = issues.filter((i) => i.description.includes("翻拍"));
    const hegui = issues.filter((i) => i.description.includes("合规") || i.description.includes("私自"));
    const parts: string[] = [];
    if (fanpai.length > 0) parts.push(`${fanpai.length}例翻拍照片`);
    if (hegui.length > 0) parts.push(`${hegui.length}例合规性问题`);
    points.push({
      title: `照片真实性和合规性存疑`,
      desc: `${parts.join("、")}。部分抄表员未到水表现场拍摄真实照片，而是翻拍已有照片应付复核；特业水表与小价表混用、私自改管等问题也未在抄表时发现上报。`,
    });
  }

  return points;
}

export default function RootCauseSlide() {
  const { includedIssues, aiInsights, printMode } = useReportData();

  // Prefer AI-generated content; fall back to local keyword analysis
  const points = useMemo(
    () => (aiInsights?.rootCauses?.length ? aiInsights.rootCauses : analyzeCommonIssues(includedIssues)),
    [aiInsights, includedIssues],
  );

  return (
    <div className="slide-shell relative">
      <ChapterBadge number="05" title="共性问题归纳" />
      <div className="section-kicker">COMMON ISSUES</div>
      <h2 className="section-title">从案例中看到的共性问题</h2>

      <div className="mt-10">
        <InsightGrid items={points} printMode={printMode} />
      </div>
    </div>
  );
}
