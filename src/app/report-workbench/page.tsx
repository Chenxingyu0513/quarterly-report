"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ImageSquare,
  PencilSimple,
  Play,
  PresentationChart,
  SpinnerGap,
} from "@phosphor-icons/react";
import CaseSelectionPanel from "@/components/CaseSelectionPanel";
import WorkstationNav from "@/components/WorkstationNav";
import OfflineExportButton from "@/components/OfflineExportButton";
import { StepStatus, StepCard } from "@/components/StepCard";
import { formatReportPeriod } from "@/lib/report-period";

interface WorkstationStatus {
  env: {
    hasEnv: boolean;
    hasFeishu: boolean;
    hasDeepSeek: boolean;
  };
  data: {
    hasQualityIssues: boolean;
    hasReportMeta: boolean;
    hasAiInsights: boolean;
    hasAiDraft: boolean;
    hasCustomerMaster: boolean;
    qualityIssuesUpdatedAt?: string;
    reportPeriod?: string;
    generatedAt?: string;
    caseCount?: number;
  };
  reportMeta?: {
    reportPeriod?: string;
    reportDepartment?: string;
    generatedAt?: string;
  };
  archive?: {
    publishedCount: number;
    lastPublish?: {
      hasPublished: boolean;
      period?: string;
      slug?: string;
      publishedAt?: string;
      caseCount?: number;
      reportUrl?: string;
      hasBackup?: boolean;
    };
  };
}

interface CaseSummary {
  total: number;
  included: number;
  keyCases: number;
  includedKeyCases: number;
  typicalCases: number;
  includedTypicalCases: number;
}

// ── Main Page ─────────────────────────────────────────────

export default function WorkstationPage() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<WorkstationStatus | null>(null);
  const [caseSummary, setCaseSummary] = useState<CaseSummary | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [imageCheckResult, setImageCheckResult] = useState<string | null>(null);
  const [imageCheckRunning, setImageCheckRunning] = useState(false);
  const [expandedStep, setExpandedStep] = useState<string | null>(null);
  const [steps, setSteps] = useState<StepStatus[]>([
    {
      id: "sync",
      title: "数据准备",
      description: "从飞书多维表格同步案例数据，生成本地数据文件",
      status: "pending",
      buttonText: "执行导入",
      doneButtonText: "重新导入",
    },
    {
      id: "cases",
      title: "案例选择",
      description: "选择汇报期次，确认纳入汇报的案例",
      status: "pending",
      buttonText: "打开选择",
      doneButtonText: "继续调整",
    },
    {
      id: "ai-draft",
      title: "AI 初稿生成",
      description: "调用 DeepSeek API 生成第五、六章 AI 内容初稿",
      status: "pending",
      buttonText: "生成初稿",
      doneButtonText: "重新生成",
    },
    {
      id: "ai-confirm",
      title: "AI 内容确认",
      description: "在编辑页面确认或修改 AI 生成的内容",
      status: "pending",
      buttonText: "打开确认",
      doneButtonText: "继续修改",
    },
    {
      id: "publish",
      title: "发布汇报",
      description: "确认无误后发布为只读归档（可先在辅助工具中预览演示稿）",
      status: "pending",
      buttonText: "立即发布",
      doneButtonText: "重新发布",
    },
  ]);

  const refreshWorkflow = useCallback(async () => {
    const [statusRes, casesRes, aiRes] = await Promise.all([
      fetch("/api/workstation/status", { cache: "no-store" }),
      fetch("/api/workstation/cases", { cache: "no-store" }),
      fetch("/api/ai-insights", { cache: "no-store" }),
    ]);
    if (!statusRes.ok || !casesRes.ok || !aiRes.ok) {
      throw new Error("工作流状态读取失败");
    }

    const data = await statusRes.json();
    const casesData = await casesRes.json();
    const aiData = await aiRes.json();
    const summary = casesData.summary as CaseSummary | undefined;
    const period = casesData.reportPeriod || data.reportMeta?.reportPeriod || data.data.reportPeriod || "";
    const caseConfirmation = casesData.confirmation as {
      valid?: boolean;
      confirmedAt?: string;
    } | undefined;
    const draftCount = (aiData.draft?.rootCauses?.length ?? 0) + (aiData.draft?.improvements?.length ?? 0);
    const officialCount = (aiData.official?.rootCauses?.length ?? 0) + (aiData.official?.improvements?.length ?? 0);
    const draftMatches = !!period && aiData.draftMeta?.reportPeriod === period;
    const officialMatches = !!period && aiData.officialMeta?.reportPeriod === period;
    const casesConfirmed = caseConfirmation?.valid === true;
    const draftGeneratedAfterCaseConfirmation =
      !!aiData.draftMeta?.generatedAt &&
      !!caseConfirmation?.confirmedAt &&
      new Date(aiData.draftMeta.generatedAt).getTime() >=
        new Date(caseConfirmation.confirmedAt).getTime();
    const syncDone = !!data.data.hasQualityIssues && (data.data.caseCount ?? 0) > 0;
    const casesDone =
      syncDone &&
      !!data.data.hasReportMeta &&
      casesConfirmed &&
      (summary?.included ?? 0) > 0;
    const draftDone =
      casesDone &&
      !!data.data.hasAiDraft &&
      draftMatches &&
      draftGeneratedAfterCaseConfirmation &&
      draftCount > 0;
    const confirmDone = draftDone && !!data.data.hasAiInsights && officialMatches && !!aiData.officialMeta?.confirmedAt && officialCount > 0;
    const lastPublish = data.archive?.lastPublish;
    const publishDone =
      confirmDone &&
      !!lastPublish?.hasPublished &&
      lastPublish.period === period &&
      !!lastPublish.publishedAt &&
      new Date(lastPublish.publishedAt).getTime() >= new Date(aiData.officialMeta.confirmedAt).getTime();

    setStatus(data);
    setCaseSummary(summary ?? null);
    const needsRedo = (prev: StepStatus, condition: boolean): "success" | "needs_redo" | "pending" =>
      condition ? "success" : prev.status === "success" ? "needs_redo" : "pending";
    setSteps((previous) => previous.map((step) => {
      // 不覆盖正在执行的步骤（避免 15 秒轮询干扰发布等长时间操作）
      if (step.status === "running") return step;
      if (step.id === "sync") {
        return {
          ...step,
          status: needsRedo(step, syncDone),
          details: syncDone ? `已同步 ${data.data.caseCount ?? 0} 条案例` : undefined,
          blockedReason: undefined,
        };
      }
      if (step.id === "cases") {
        return {
          ...step,
          status: needsRedo(step, casesDone),
          details: casesDone
            ? `已保存 ${period}，纳入 ${summary?.included ?? 0} 条（重点 ${summary?.includedKeyCases ?? 0} / 典型 ${summary?.includedTypicalCases ?? 0}）`
            : undefined,
          blockedReason: syncDone
            ? undefined
            : "先完成数据同步",
        };
      }
      if (step.id === "ai-draft") {
        return {
          ...step,
          status: needsRedo(step, draftDone),
          details: draftDone
            ? `草稿与 ${period} 匹配，共 ${draftCount} 条内容`
            : undefined,
          blockedReason: !casesDone
            ? casesConfirmed
              ? "本期至少需要纳入 1 条案例"
              : "本期案例尚未确认或确认已失效"
            : data.env.hasDeepSeek
              ? undefined
              : "配置 DEEPSEEK_API_KEY",
        };
      }
      if (step.id === "ai-confirm") {
        return {
          ...step,
          status: needsRedo(step, confirmDone),
          details: confirmDone
            ? `已人工确认 ${officialCount} 条正式内容`
            : undefined,
          blockedReason: draftDone ? undefined : "先生成与本期匹配的 AI 草稿",
        };
      }
      return {
        ...step,
        status: needsRedo(step, publishDone),
        details: publishDone
          ? `已发布 ${lastPublish.period}，时间 ${new Date(lastPublish.publishedAt).toLocaleString("zh-CN")}`
          : undefined,
        blockedReason: confirmDone ? undefined : "先确认并保存正式 AI 内容",
      };
    }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        await refreshWorkflow();
      } catch (error) {
        if (!cancelled) console.error("Failed to fetch workflow:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    const handleFocus = () => {
      refreshWorkflow().catch((error) => console.error("Failed to refresh workflow:", error));
    };
    window.addEventListener("focus", handleFocus);
    // Poll every 15s to catch changes from other tabs (AI review, case selection)
    const pollInterval = setInterval(() => {
      refreshWorkflow().catch(() => {});
    }, 15000);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleFocus);
      clearInterval(pollInterval);
    };
  }, [refreshWorkflow]);

  const updateStep = (id: string, updates: Partial<StepStatus>) => {
    setSteps((prev) => prev.map((step) => (step.id === id ? { ...step, ...updates } : step)));
  };

  const syncTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Handlers ────────────────────────────────────────────

  const handleSync = useCallback(async () => {
    updateStep("sync", { status: "running", error: undefined, details: "正在从飞书同步数据..." });

    // Poll progress while running
    syncTimerRef.current = setInterval(async () => {
      try {
        const r = await fetch("/api/workstation/sync/progress");
        const p = await r.json();
        if (p.running) {
          updateStep("sync", { details: p.phase || "同步中..." });
        }
      } catch { /* ignore polling errors */ }
    }, 3000);

    try {
      const res = await fetch("/api/workstation/sync", { method: "POST" });
      const data = await res.json();
      if (syncTimerRef.current) { clearInterval(syncTimerRef.current); syncTimerRef.current = null; }
      if (data.success) {
        updateStep("sync", {
          status: "success",
          details: `已同步 ${data.caseCount} 个案例（重点 ${data.keyCases}，典型 ${data.typicalCases}）`,
        });
        await refreshWorkflow();
      } else {
        updateStep("sync", { status: "error", error: data.error });
      }
    } catch {
      if (syncTimerRef.current) { clearInterval(syncTimerRef.current); syncTimerRef.current = null; }
      updateStep("sync", { status: "error", error: "请求失败" });
    }
  }, [refreshWorkflow]);

  const handleGenerateAiDraft = async () => {
    updateStep("ai-draft", { status: "running", error: undefined });
    try {
      const res = await fetch("/api/workstation/generate-ai-draft", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        updateStep("ai-draft", {
          status: "success",
          details: `基于 ${data.caseCount} 例纳入案例生成：共性问题 ${data.rootCauses} 条，改进建议 ${data.improvements} 条`,
        });
        await refreshWorkflow();
      } else {
        updateStep("ai-draft", { status: "error", error: data.error });
      }
    } catch {
      updateStep("ai-draft", { status: "error", error: "请求失败" });
    }
  };

  const handlePublish = async () => {
    const archive = status?.archive;
    if (archive?.lastPublish?.hasPublished) {
      const confirmed = window.confirm(
        `即将重新发布「${archive.lastPublish.period}」，这会替换已有的发布快照。\n\n确认继续？`
      );
      if (!confirmed) return;
    }

    updateStep("publish", { status: "running", error: undefined });
    setPublishedSlug(null);
    try {
      const res = await fetch("/api/workstation/publish", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setPublishedSlug(data.slug);
        setPublishedAt(data.publishedAt ? new Date(data.publishedAt).toLocaleString("zh-CN") : null);

        const v = data.verification;
        const republishTag = data.isRepublish ? "（覆盖发布）" : "";
        let details = `已发布 ${data.period}${republishTag}（${data.caseCount} 例，重点 ${data.keyCases}，典型 ${data.typicalCases}）`;
        if (v) {
          const checks = [
            v.pageAccessible ? "页面 ✓" : "页面 ✗",
            v.pdfExists ? "PDF ✓" : "PDF ✗",
            `图片 ${v.imageCount}/${v.totalImages}`,
          ];
          details += ` · 验收：${checks.join("，")} — ${v.passed ? "全部通过" : "存在问题"}`;
        }
        updateStep("publish", { status: "success", details });

        setTimeout(() => {
          fetch("/api/workstation/status").then((r) => r.json()).then((d) => setStatus(d));
        }, 500);
      } else {
        updateStep("publish", { status: "error", error: data.error });
      }
    } catch {
      updateStep("publish", { status: "error", error: "请求失败" });
    }
  };

  const handleRollback = async () => {
    const slug = status?.archive?.lastPublish?.slug;
    if (!slug) return;

    const confirmed = window.confirm(
      `即将回滚「${status?.archive?.lastPublish?.period || slug}」到上一版本。\n\n确认继续？`
    );
    if (!confirmed) return;

    try {
      const res = await fetch("/api/workstation/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      const data = await res.json();
      if (data.success) {
        window.alert("回滚成功。页面将刷新。");
        window.location.reload();
      } else {
        window.alert(`回滚失败：${data.error}`);
      }
    } catch {
      window.alert("回滚请求失败");
    }
  };

  const handleCheckImages = async () => {
    setImageCheckRunning(true);
    setImageCheckResult(null);
    try {
      const res = await fetch("/api/workstation/check-images", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        const broken = data.brokenImages || 0;
        setImageCheckResult(
          broken > 0
            ? `${data.okImages}/${data.totalImages} 张正常，${broken} 张异常`
            : `全部通过：${data.okImages}/${data.totalImages} 张正常`
        );
      } else {
        setImageCheckResult(`检查失败：${data.error || "未知错误"}`);
      }
    } catch {
      setImageCheckResult("请求失败");
    } finally {
      setImageCheckRunning(false);
    }
  };

  const handleStep = (stepId: string) => {
    switch (stepId) {
      case "sync":
        handleSync();
        break;
      case "cases":
        setExpandedStep((prev) => (prev === "cases" ? null : "cases"));
        break;
      case "ai-draft":
        handleGenerateAiDraft();
        break;
      case "ai-confirm":
        window.location.assign("/ai-review");
        break;
      case "publish":
        handlePublish();
        break;
    }
  };

  const handleCasesSaved = async () => {
    await refreshWorkflow();
    setExpandedStep(null);
    window.requestAnimationFrame(() => {
      document
        .getElementById("workflow-step-ai-draft")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  // ── Derived state ───────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-primary">
        <span className="text-l4 text-text-muted">加载中...</span>
      </div>
    );
  }

  const total = caseSummary?.total ?? status?.data.caseCount ?? 0;
  const included = caseSummary?.included ?? total;
  const keyCases = caseSummary?.keyCases ?? 0;
  const includedKeyCases = caseSummary?.includedKeyCases ?? keyCases;
  const typicalCases = caseSummary?.typicalCases ?? 0;
  const includedTypicalCases = caseSummary?.includedTypicalCases ?? typicalCases;
  const reportPeriod = status?.reportMeta?.reportPeriod ?? status?.data.reportPeriod ?? "";
  const reportPeriodTitle = formatReportPeriod(reportPeriod);
  const completedSteps = steps.filter((s) => s.status === "success").length;
  const nextStep = steps.find((step) => step.status !== "success" && !step.blockedReason);
  const archive = status?.archive;
  const lastPublish = archive?.lastPublish;
  const hasPublished = !!lastPublish?.hasPublished;

  return (
    <main className="workstation-shell workstation-scroll ws-scrollbar">
      <WorkstationNav current="report" />
      <div className="workstation-content">

        {/* ── Header ── */}
        <header className="workflow-hero">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="workspace-eyebrow"><Play size={14} weight="fill" /> REPORT WORKFLOW</div>
              <h1>
                汇报生成工作台
              </h1>
              <p>
                按数据时间链推进。上游内容一旦更新，旧的案例确认、AI 草稿或发布状态会自动失效。
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 pt-1">
              {!status?.env.hasEnv && (
                <span className="badge-danger">缺少 .env 配置</span>
              )}
              {status?.env.hasEnv && !status.env.hasFeishu && (
                <span className="badge badge-warning">飞书配置不完整</span>
              )}
              {status?.env.hasEnv && !status.env.hasDeepSeek && (
                <span className="badge badge-warning">未配置 DeepSeek</span>
              )}
            </div>
          </div>
          <div className="workflow-progress">
            <div>
              <span>本期进度</span>
              <strong>{completedSteps}/{steps.length}</strong>
            </div>
            <div className="workflow-progress-track">
              <span style={{ width: `${(completedSteps / steps.length) * 100}%` }} />
            </div>
            <div className="workflow-next">
              <span>下一步</span>
              <strong>{nextStep?.title || "流程已完成"}</strong>
            </div>
          </div>
        </header>

        {/* ── Metrics ── */}
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MetricCard label="纳入汇报" value={included} unit={`/${total} 例`} />
          <MetricCard label="重点案例" value={includedKeyCases} unit={`/${keyCases} 例`} accent="warning" />
          <MetricCard label="典型案例" value={includedTypicalCases} unit={`/${typicalCases} 例`} />
          <MetricCard label="汇报期次" value={reportPeriodTitle || "—"} note={`${completedSteps}/${steps.length} 步骤已完成`} />
        </div>

        {/* ── A. 本期汇报准备 ── */}
        <section className="ws-section ws-section-process mb-10">
          <div className="mb-4 flex items-center gap-3">
            <span className="ws-section-label">流程</span>
            <h2 className="ws-section-title">本期汇报准备</h2>
            <div className="h-px flex-1 bg-border-subtle" />
            <span className="text-l4-sm font-medium text-text-muted">{completedSteps}/{steps.length}</span>
          </div>

          <div className="space-y-3">
            {steps.map((step, i) => (
              <StepCard
                key={step.id}
                step={step}
                index={i}
                total={steps.length}
                onExecute={() => handleStep(step.id)}
                expanded={step.id === "cases" && expandedStep === "cases"}
                onToggle={step.id === "cases" ? () => handleStep("cases") : undefined}
              >
                {step.id === "cases" && expandedStep === "cases" && (
                  <CaseSelectionPanel onSaved={handleCasesSaved} />
                )}
              </StepCard>
            ))}
          </div>

          {/* Publish success banner */}
          {publishedSlug && (
            <div className="mt-4 space-y-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
                <span className="text-l4 font-bold text-emerald-300">本期汇报已冻结发布</span>
                {publishedAt && (
                  <span className="text-l4-sm text-text-muted">{publishedAt}</span>
                )}
              </div>
              <div className="flex items-center gap-4 pl-5">
                <div className="text-l4 text-text-secondary">
                  只读地址：
                  <Link
                    href={`/reports/${publishedSlug}`}
                    target="_blank"
                    className="font-mono font-bold text-emerald-400 hover:underline"
                  >
                    /reports/{publishedSlug}
                  </Link>
                </div>
                <Link
                  href={`/reports/${publishedSlug}`}
                  target="_blank"
                  className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-l4-sm font-bold text-emerald-300 transition hover:bg-emerald-500/30"
                >
                  打开本期 →
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* ── B. 归档管理 ── */}
        <section className="ws-section ws-section-archive mb-10">
          <div className="mb-4 flex items-center gap-3">
            <span className="ws-section-label">归档</span>
            <h2 className="ws-section-title">归档管理</h2>
            <div className="h-px flex-1 bg-border-subtle" />
            {archive && archive.publishedCount > 0 && (
              <span className="text-l4-sm font-medium text-text-muted">
                已发布 {archive.publishedCount} 期
              </span>
            )}
          </div>

          {hasPublished && lastPublish ? (
            <div className="rounded-xl border border-border-subtle bg-bg-panel p-5">
              {/* Last publish info */}
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-l4-sm text-text-muted">
                <span>
                  最近发布：<span className="font-semibold text-text-primary">{formatReportPeriod(lastPublish.period)}</span>
                </span>
                {lastPublish.publishedAt && (
                  <>
                    <span className="text-border-strong">|</span>
                    <span>{new Date(lastPublish.publishedAt).toLocaleDateString("zh-CN")}</span>
                  </>
                )}
                {lastPublish.caseCount != null && (
                  <>
                    <span className="text-border-strong">|</span>
                    <span>{lastPublish.caseCount} 例</span>
                  </>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap gap-2.5">
                {lastPublish.reportUrl && (
                  <Link
                    href={lastPublish.reportUrl}
                    target="_blank"
                    className="inline-flex items-center gap-2 rounded-lg bg-accent/10 px-4 py-2 text-l4 font-bold text-accent-strong transition hover:bg-accent/20"
                  >
                    查看归档
                  </Link>
                )}
                {lastPublish.slug && (
                  <Link
                    href={`/api/reports/${lastPublish.slug}/pdf`}
                    className="inline-flex items-center gap-2 rounded-lg border border-border-subtle px-4 py-2 text-l4 font-bold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
                  >
                    下载 PDF
                  </Link>
                )}
                {lastPublish.slug && <OfflineExportButton slug={lastPublish.slug} />}
                {lastPublish.slug && (
                  <Link
                    href={`/reports/${lastPublish.slug}/print`}
                    className="inline-flex items-center gap-2 rounded-lg border border-border-subtle px-4 py-2 text-l4 font-bold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
                  >
                    打印版
                  </Link>
                )}
                {lastPublish.slug && (
                  <Link
                    href="/reports"
                    className="inline-flex items-center gap-2 rounded-lg border border-border-subtle px-4 py-2 text-l4 font-bold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
                  >
                    全部归档
                  </Link>
                )}
                {lastPublish.hasBackup && (
                  <button
                    type="button"
                    onClick={handleRollback}
                    className="inline-flex items-center gap-2 rounded-lg border border-warning/20 px-4 py-2 text-l4 font-bold text-warning transition hover:bg-warning-soft"
                  >
                    回滚上一版
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border-subtle bg-bg-panel/50 px-5 py-8 text-center text-l4 text-text-muted">
              尚无已发布内容。完成上方流程后发布即可在此管理归档。
            </div>
          )}
        </section>

        {/* ── C. 辅助工具 ── */}
        <section className="ws-section ws-section-tools mb-10">
          <div className="mb-4 flex items-center gap-3">
            <span className="ws-section-label">工具</span>
            <h2 className="ws-section-title">辅助工具</h2>
            <div className="h-px flex-1 bg-border-subtle" />
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/presentation"
              target="_blank"
              className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-panel px-5 py-3 text-l4 text-text-secondary transition-all hover:border-accent/30 hover:bg-accent-soft hover:text-accent-strong"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft text-accent-strong transition group-hover:bg-accent group-hover:text-bg-primary">
                <PresentationChart size={16} weight="duotone" />
              </span>
              演示稿预览
            </Link>
            <Link
              href="/ai-review"
              target="_blank"
              className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-panel px-5 py-3 text-l4 text-text-secondary transition-all hover:border-accent/30 hover:bg-accent-soft hover:text-accent-strong"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft text-accent-strong transition group-hover:bg-accent group-hover:text-bg-primary">
                <PencilSimple size={16} weight="duotone" />
              </span>
              AI 内容编辑
            </Link>
            <button
              type="button"
              onClick={handleCheckImages}
              disabled={imageCheckRunning}
              className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-panel px-5 py-3 text-l4 text-text-secondary transition-all hover:border-accent/30 hover:bg-accent-soft hover:text-accent-strong disabled:opacity-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft text-accent-strong transition group-hover:bg-accent group-hover:text-bg-primary">
                {imageCheckRunning ? <SpinnerGap size={16} className="animate-spin" /> : <ImageSquare size={16} weight="duotone" />}
              </span>
              图片诊断
            </button>
          </div>

          {imageCheckResult && (
            <div className="mt-3 rounded-lg border border-border-subtle bg-bg-panel px-4 py-2.5 text-l4-sm text-text-secondary">
              图片诊断结果：{imageCheckResult}
            </div>
          )}
        </section>

      </div>
    </main>
  );
}

// ── Metric Card ───────────────────────────────────────────

function MetricCard({
  label,
  value,
  unit,
  note,
  accent,
}: {
  label: string;
  value: string | number;
  unit?: string;
  note?: string;
  accent?: "warning";
}) {
  const isText = typeof value === "string";
  return (
    <div className="metric-card">
      <div className="metric-label">{label}</div>
      <div className="metric-value-row">
        <div
          className={`metric-number ${accent === "warning" ? "!text-warning" : ""} ${isText ? "!text-[clamp(1.1rem,1.8vw,1.6rem)]" : ""}`}
        >
          {value}
        </div>
        {unit && <div className="metric-unit">{unit}</div>}
      </div>
      {note && <div className="metric-note">{note}</div>}
    </div>
  );
}
