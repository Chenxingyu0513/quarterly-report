"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CaseSelectionPanel from "@/components/CaseSelectionPanel";

interface StepStatus {
  id: string;
  title: string;
  description: string;
  status: "pending" | "running" | "success" | "error";
  error?: string;
  details?: string;
  buttonText: string;
  doneButtonText: string;
}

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

// ── Step Card ─────────────────────────────────────────────

function StatusBadge({ status }: { status: StepStatus["status"] }) {
  if (status === "success") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[0.78rem] font-bold text-emerald-400 ring-1 ring-emerald-500/20">
        已完成
      </span>
    );
  }
  if (status === "running") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-accent/20 px-3 py-1 text-[0.78rem] font-bold text-accent-strong ring-1 ring-accent/25 animate-pulse">
        执行中
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-danger/20 px-3 py-1 text-[0.78rem] font-bold text-danger ring-1 ring-danger/25">
        失败
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1 text-[0.78rem] font-bold text-text-muted ring-1 ring-white/[0.06]">
      未开始
    </span>
  );
}

function StepCard({
  step,
  index,
  total,
  onExecute,
  expanded,
  onToggle,
  children,
}: {
  step: StepStatus;
  index: number;
  total: number;
  onExecute: () => void;
  expanded?: boolean;
  onToggle?: () => void;
  children?: React.ReactNode;
}) {
  const isDone = step.status === "success";
  const isRunning = step.status === "running";
  const isError = step.status === "error";
  const isActive = !isDone && !isError && !isRunning;
  const isLast = index === total - 1;
  const hasChildren = !!children;

  return (
    <div className="relative">
      <div
        className={`ws-step-card border-l-2 ${
          isDone ? "is-done border-emerald-500/40" : isActive ? "is-active border-accent/50" : isError ? "is-error border-danger/40" : "border-accent/30"
        }`}
      >
        <div
          className={`ws-step-num ${
            isDone ? "is-done" : isActive ? "is-active" : isError ? "is-error" : ""
          }`}
        >
          {isDone ? "✓" : index + 1}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span className="text-[1.1rem] font-bold text-text-primary">{step.title}</span>
            <StatusBadge status={step.status} />
          </div>
          <div className="mt-0.5 text-[0.85rem] leading-relaxed text-text-secondary">
            {step.description}
          </div>

          {/* Result summary — shown for all states */}
          {step.details && (
            <div className={`mt-2.5 rounded-lg px-3.5 py-3 text-[0.85rem] font-medium leading-relaxed ${
              isDone
                ? "bg-emerald-500/15 text-emerald-300/90 ring-1 ring-emerald-500/20"
                : isError
                  ? "bg-danger/10 text-danger/90 ring-1 ring-danger/15"
                  : "bg-white/[0.04] text-text-secondary ring-1 ring-white/[0.05]"
            }`}>
              {isDone && <span className="mr-1.5">✓</span>}
              {step.details}
            </div>
          )}
          {step.error && !step.details && (
            <div className="mt-2.5 rounded-lg bg-danger/10 px-3.5 py-3 text-[0.85rem] font-medium text-danger/90 ring-1 ring-danger/15">
              <span className="mr-1.5">✗</span>{step.error}
            </div>
          )}
        </div>

        <div className="flex shrink-0 gap-2">
          {hasChildren && onToggle && (
            <button
              onClick={onToggle}
              className={`rounded-lg px-4 py-2 text-[0.9rem] font-bold transition-all ${
                expanded
                  ? "border border-accent/30 text-accent-strong bg-accent-soft"
                  : "bg-accent text-bg-primary hover:bg-accent-strong hover:shadow-[0_0_16px_rgba(201,169,110,0.25)]"
              }`}
              type="button"
            >
              {expanded ? "收起" : isDone ? step.doneButtonText : step.buttonText}
            </button>
          )}
          {!hasChildren && (
            <>
              <button
                onClick={onExecute}
                disabled={isRunning}
                className={`rounded-lg px-4 py-2 text-[0.9rem] font-bold transition-all disabled:opacity-50 ${
                  isDone
                    ? "border border-border-subtle text-text-muted hover:border-border-strong hover:text-text-secondary"
                    : "bg-accent text-bg-primary hover:bg-accent-strong hover:shadow-[0_0_16px_rgba(201,169,110,0.25)]"
                }`}
                type="button"
              >
                {isRunning ? "执行中..." : isDone ? step.doneButtonText : step.buttonText}
              </button>
              {isError && (
                <button
                  onClick={onExecute}
                  className="rounded-lg border border-danger/30 px-4 py-2 text-[0.85rem] font-bold text-danger transition hover:bg-danger-soft"
                  type="button"
                >
                  重试
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Inline expandable content */}
      {expanded && children && (
        <div className="mt-2 ml-[3.5rem]">{children}</div>
      )}

      {!isLast && (
        <div className={`ws-step-connector ${isDone ? "is-done" : ""}`} />
      )}
    </div>
  );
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

  useEffect(() => {
    let cancelled = false;
    async function loadStatus() {
      try {
        const [statusRes, casesRes, aiRes] = await Promise.all([
          fetch("/api/workstation/status"),
          fetch("/api/workstation/cases"),
          fetch("/api/ai-insights"),
        ]);

        let aiData: { official?: { rootCauses?: unknown[]; improvements?: unknown[] }; draft?: { rootCauses?: unknown[]; improvements?: unknown[] } } | null = null;
        if (aiRes.ok) {
          aiData = await aiRes.json();
        }

        if (!cancelled && statusRes.ok) {
          const data = await statusRes.json();
          setStatus(data);

          setSteps((prev) =>
            prev.map((step) => {
              if (step.id === "sync") {
                return {
                  ...step,
                  status: data.data.hasQualityIssues ? "success" : "pending",
                  details: data.data.hasQualityIssues
                    ? `已导入 ${data.data.caseCount || 0} 条案例`
                    : undefined,
                };
              }
              if (step.id === "cases") {
                const period = data.reportMeta?.reportPeriod || "未知";
                return {
                  ...step,
                  status: data.data.hasReportMeta ? "success" : "pending",
                  details: data.data.hasReportMeta
                    ? `已保存，汇报期次：${period}`
                    : undefined,
                };
              }
              if (step.id === "ai-draft") {
                const rc = aiData?.draft?.rootCauses?.length ?? 0;
                const im = aiData?.draft?.improvements?.length ?? 0;
                return {
                  ...step,
                  status: data.data.hasAiDraft ? "success" : "pending",
                  details: data.data.hasAiDraft
                    ? `已生成，共性问题 ${rc} 条 / 改进措施 ${im} 条`
                    : undefined,
                };
              }
              if (step.id === "ai-confirm") {
                const rc = aiData?.official?.rootCauses?.length ?? 0;
                const im = aiData?.official?.improvements?.length ?? 0;
                return {
                  ...step,
                  status: data.data.hasAiInsights ? "success" : "pending",
                  details: data.data.hasAiInsights
                    ? `已确认并写入正式内容（${rc}+${im} 条）`
                    : undefined,
                };
              }
              return step;
            }),
          );
        }

        if (!cancelled && casesRes.ok) {
          const casesData = await casesRes.json();
          setCaseSummary(casesData.summary);

          // Update cases step with richer details
          const s = casesData.summary;
          if (s) {
            setSteps((prev) =>
              prev.map((step) =>
                step.id === "cases" && step.status === "success"
                  ? {
                      ...step,
                      details: `已保存，当前纳入 ${s.included ?? 0} 条（重点 ${s.includedKeyCases ?? 0} / 典型 ${s.includedTypicalCases ?? 0}）`,
                    }
                  : step,
              ),
            );
          }
        }
      } catch (err) {
        if (!cancelled) console.error("Failed to fetch status:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadStatus();
    return () => { cancelled = true; };
  }, []);

  const updateStep = (id: string, updates: Partial<StepStatus>) => {
    setSteps((prev) => prev.map((step) => (step.id === id ? { ...step, ...updates } : step)));
  };

  // ── Handlers ────────────────────────────────────────────

  const handleSync = async () => {
    updateStep("sync", { status: "running", error: undefined });
    try {
      const res = await fetch("/api/workstation/sync", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        updateStep("sync", {
          status: "success",
          details: `已同步 ${data.caseCount} 个案例（重点 ${data.keyCases}，典型 ${data.typicalCases}）`,
        });
        window.location.reload();
      } else {
        updateStep("sync", { status: "error", error: data.error });
      }
    } catch {
      updateStep("sync", { status: "error", error: "请求失败" });
    }
  };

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
        window.location.reload();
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
        window.open("/ai-review", "_blank");
        updateStep("ai-confirm", { status: "success", details: "已在新窗口打开 AI 确认页面" });
        break;
      case "publish":
        handlePublish();
        break;
    }
  };

  // ── Derived state ───────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-primary">
        <span className="text-[0.95rem] text-text-muted">加载中...</span>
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
  const completedSteps = steps.filter((s) => s.status === "success").length;
  const archive = status?.archive;
  const lastPublish = archive?.lastPublish;
  const hasPublished = !!lastPublish?.hasPublished;

  return (
    <main className="h-screen overflow-y-auto bg-bg-primary ws-scrollbar">
      <div className="mx-auto max-w-[1200px] px-6 py-8">

        {/* ── Header ── */}
        <header className="mb-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="section-kicker">工作台</div>
              <h1 className="text-[2.2rem] font-bold leading-tight tracking-tight text-text-primary">
                汇报生成工作台
              </h1>
              <p className="mt-2 max-w-lg text-[0.95rem] leading-relaxed text-text-secondary">
                按步骤完成季度汇报准备 — 数据同步、案例筛选、AI 辅助生成、预览发布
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
        </header>

        {/* ── Metrics ── */}
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MetricCard label="纳入汇报" value={included} unit={`/${total} 例`} />
          <MetricCard label="重点案例" value={includedKeyCases} unit={`/${keyCases} 例`} accent="warning" />
          <MetricCard label="典型案例" value={includedTypicalCases} unit={`/${typicalCases} 例`} />
          <MetricCard label="汇报期次" value={reportPeriod || "—"} note={`${completedSteps}/${steps.length} 步骤已完成`} />
        </div>

        {/* ── A. 本期汇报准备 ── */}
        <section className="mb-10 rounded-2xl bg-bg-panel/40 p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="inline-flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.14em] text-accent-strong">
              <span className="inline-block h-px w-5 bg-accent/40" />
              流程
            </span>
            <h2 className="text-[1.15rem] font-bold text-text-primary">本期汇报准备</h2>
            <div className="h-px flex-1 bg-border-subtle" />
            <span className="text-[0.85rem] font-medium text-text-muted">{completedSteps}/{steps.length}</span>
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
                  <CaseSelectionPanel />
                )}
              </StepCard>
            ))}
          </div>

          {/* Publish success banner */}
          {publishedSlug && (
            <div className="mt-4 space-y-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
                <span className="text-[0.95rem] font-bold text-emerald-300">本期汇报已冻结发布</span>
                {publishedAt && (
                  <span className="text-[0.85rem] text-text-muted">{publishedAt}</span>
                )}
              </div>
              <div className="flex items-center gap-4 pl-5">
                <div className="text-[0.9rem] text-text-secondary">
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
                  className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-[0.85rem] font-bold text-emerald-300 transition hover:bg-emerald-500/30"
                >
                  打开本期 →
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* ── B. 归档管理 ── */}
        <section className="mb-10 rounded-2xl bg-bg-panel/25 p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="inline-flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.14em] text-accent-strong">
              <span className="inline-block h-px w-5 bg-accent/40" />
              归档
            </span>
            <h2 className="text-[1.15rem] font-bold text-text-primary">归档管理</h2>
            <div className="h-px flex-1 bg-border-subtle" />
            {archive && archive.publishedCount > 0 && (
              <span className="text-[0.85rem] font-medium text-text-muted">
                已发布 {archive.publishedCount} 期
              </span>
            )}
          </div>

          {hasPublished && lastPublish ? (
            <div className="rounded-xl border border-border-subtle bg-bg-panel p-5">
              {/* Last publish info */}
              <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.85rem] text-text-muted">
                <span>
                  最近发布：<span className="font-semibold text-text-primary">{lastPublish.period}</span>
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
                    className="inline-flex items-center gap-2 rounded-lg bg-accent/10 px-4 py-2 text-[0.9rem] font-bold text-accent-strong transition hover:bg-accent/20"
                  >
                    查看归档
                  </Link>
                )}
                {lastPublish.slug && (
                  <Link
                    href={`/api/reports/${lastPublish.slug}/pdf`}
                    className="inline-flex items-center gap-2 rounded-lg border border-border-subtle px-4 py-2 text-[0.9rem] font-bold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
                  >
                    下载 PDF
                  </Link>
                )}
                {lastPublish.slug && (
                  <Link
                    href={`/reports/${lastPublish.slug}/print`}
                    className="inline-flex items-center gap-2 rounded-lg border border-border-subtle px-4 py-2 text-[0.9rem] font-bold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
                  >
                    打印版
                  </Link>
                )}
                {lastPublish.slug && (
                  <Link
                    href="/reports"
                    className="inline-flex items-center gap-2 rounded-lg border border-border-subtle px-4 py-2 text-[0.9rem] font-bold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
                  >
                    全部归档
                  </Link>
                )}
                {lastPublish.hasBackup && (
                  <button
                    type="button"
                    onClick={handleRollback}
                    className="inline-flex items-center gap-2 rounded-lg border border-warning/20 px-4 py-2 text-[0.9rem] font-bold text-warning transition hover:bg-warning-soft"
                  >
                    回滚上一版
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border-subtle bg-bg-panel/50 px-5 py-8 text-center text-[0.9rem] text-text-muted">
              尚无已发布内容。完成上方流程后发布即可在此管理归档。
            </div>
          )}
        </section>

        {/* ── C. 辅助工具 ── */}
        <section className="mb-10 rounded-2xl bg-bg-panel/30 p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="inline-flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.14em] text-accent-strong">
              <span className="inline-block h-px w-5 bg-accent/40" />
              工具
            </span>
            <h2 className="text-[1.15rem] font-bold text-text-primary">辅助工具</h2>
            <div className="h-px flex-1 bg-border-subtle" />
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/presentation"
              target="_blank"
              className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-panel px-5 py-3 text-[0.9rem] text-text-secondary transition-all hover:border-accent/30 hover:bg-accent-soft hover:text-accent-strong"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft text-[0.7rem] font-bold text-accent-strong transition group-hover:bg-accent group-hover:text-bg-primary">
                ▸
              </span>
              演示稿预览
            </Link>
            <Link
              href="/ai-review"
              target="_blank"
              className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-panel px-5 py-3 text-[0.9rem] text-text-secondary transition-all hover:border-accent/30 hover:bg-accent-soft hover:text-accent-strong"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft text-[0.7rem] font-bold text-accent-strong transition group-hover:bg-accent group-hover:text-bg-primary">
                ▸
              </span>
              AI 内容编辑
            </Link>
            <button
              type="button"
              onClick={handleCheckImages}
              disabled={imageCheckRunning}
              className="group flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-panel px-5 py-3 text-[0.9rem] text-text-secondary transition-all hover:border-accent/30 hover:bg-accent-soft hover:text-accent-strong disabled:opacity-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent-soft text-[0.7rem] font-bold text-accent-strong transition group-hover:bg-accent group-hover:text-bg-primary">
                {imageCheckRunning ? "…" : "🔍"}
              </span>
              图片诊断
            </button>
          </div>

          {imageCheckResult && (
            <div className="mt-3 rounded-lg border border-border-subtle bg-bg-panel px-4 py-2.5 text-[0.85rem] text-text-secondary">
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
