"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import WorkstationNav from "@/components/WorkstationNav";
import type { InsightsData } from "@/components/insight-types";
import InsightSection from "@/components/InsightSection";
import OfficialPreviewCard from "@/components/OfficialPreviewCard";
import { formatReportPeriod } from "@/lib/report-period";

interface ApiResponse {
  official: InsightsData;
  officialMeta?: { confirmedAt?: string };
  draft: InsightsData | null;
  draftMeta?: { reportPeriod?: string; generatedAt?: string };
  reportPeriod?: string;
  caseSummary?: { total: number; included: number; keyCases: number; typicalCases: number };
}

export default function AiReviewPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [reportPeriod, setReportPeriod] = useState<string | undefined>();
  const [official, setOfficial] = useState<InsightsData>({ rootCauses: [], improvements: [] });
  const [officialMeta, setOfficialMeta] = useState<{ confirmedAt?: string }>();
  const [draft, setDraft] = useState<InsightsData | null>(null);
  const [draftMeta, setDraftMeta] = useState<{ reportPeriod?: string; generatedAt?: string }>();
  const [edited, setEdited] = useState<InsightsData>({ rootCauses: [], improvements: [] });
  const [showConfirm, setShowConfirm] = useState(false);
  const [caseSummary, setCaseSummary] = useState<{ total: number; included: number; keyCases: number; typicalCases: number } | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [restoreDraft, setRestoreDraft] = useState<InsightsData | null>(null);
  const hasUnsavedChanges = useRef(false);
  const AUTO_SAVE_KEY = "ai-review-draft";

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/ai-insights");
        if (!res.ok) throw new Error("Failed to fetch");
        const data: ApiResponse = await res.json();
        if (!cancelled) {
          setOfficial(data.official);
          setOfficialMeta(data.officialMeta);
          setDraft(data.draft);
          setDraftMeta(data.draftMeta);
          setReportPeriod(data.reportPeriod);
          setCaseSummary(data.caseSummary || null);
          const loaded = data.draft || data.official;

          // Check for auto-saved draft
          try {
            const saved = localStorage.getItem(AUTO_SAVE_KEY);
            if (saved) {
              const parsed = JSON.parse(saved);
              // Only suggest restore if draft has content and differs from loaded data
              const hasContent = parsed.rootCauses?.length > 0 || parsed.improvements?.length > 0;
              const differs = JSON.stringify(parsed) !== JSON.stringify(loaded);
              if (hasContent && differs) {
                setRestoreDraft(parsed);
              }
            }
          } catch { /* ignore corrupt storage */ }

          setEdited(loaded);
        }
      } catch {
        if (!cancelled) setError("加载数据失败");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Track unsaved changes
  useEffect(() => {
    hasUnsavedChanges.current = true;
  }, [edited]);

  // Auto-save draft every 30 seconds when unsaved changes exist
  useEffect(() => {
    const interval = setInterval(() => {
      if (!hasUnsavedChanges.current) return;
      try {
        localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(edited));
        setDraftSavedAt(new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        hasUnsavedChanges.current = false;
      } catch { /* storage full */ }
    }, 30000);
    return () => clearInterval(interval);
  }, [edited]);

  // Also save on page leave
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (hasUnsavedChanges.current) {
        try {
          localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(edited));
        } catch { /* ignore */ }
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [edited]);

  const handleClearDraft = () => {
    try { localStorage.removeItem(AUTO_SAVE_KEY); } catch { /* ignore */ }
    setRestoreDraft(null);
  };

  const handleRestoreDraft = () => {
    if (restoreDraft) {
      setEdited(restoreDraft);
      setDraftSavedAt("已恢复草稿");
    }
    handleClearDraft();
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/ai-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rootCauses: edited.rootCauses,
          improvements: edited.improvements,
          reportPeriod,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      await res.json();
      try { localStorage.removeItem(AUTO_SAVE_KEY); } catch { /* ignore */ }
      setDraftSavedAt(null);
      setSuccess(`已确认写入正式数据`);
      setShowConfirm(false);
      // Auto-redirect back to workbench after 2 seconds
      setTimeout(() => {
        window.location.href = "/report-workbench";
      }, 2000);
      const reloadRes = await fetch("/api/ai-insights");
      if (reloadRes.ok) {
        const data: ApiResponse = await reloadRes.json();
        setOfficial(data.official);
        setOfficialMeta(data.officialMeta);
        setDraft(data.draft);
        setDraftMeta(data.draftMeta);
      }
    } catch {
      setError("保存失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  const handleUseDraft = () => {
    if (draft) setEdited(draft);
  };

  const handleUseOfficial = () => {
    setEdited(official);
  };

  const handlePolish = async () => {
    setPolishing(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/ai-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "polish",
          rootCauses: edited.rootCauses,
          improvements: edited.improvements,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.polished) {
        throw new Error(data.error || "检查润色失败");
      }
      setEdited(data.polished);
      setSuccess("已完成语句检查与润色，请复核后再确认用于汇报");
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "检查润色失败");
    } finally {
      setPolishing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg-primary">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
          <span className="text-l4-sm text-text-muted">加载中...</span>
        </div>
      </div>
    );
  }

  const hasDraft = draft && draftMeta;
  const totalEdited = edited.rootCauses.length + edited.improvements.length;
  const totalOfficial = official.rootCauses.length + official.improvements.length;

  return (
    <main className="workstation-shell workstation-scroll ws-scrollbar">
      <WorkstationNav current="report" />
      <div className="workstation-content">

        {/* ── Header ── */}
        <header className="mb-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="section-kicker">AI 内容编辑</div>
              <h1 className="text-l1 font-bold leading-tight tracking-tight text-text-primary">
                第五、六章内容确认
              </h1>
              <p className="mt-2 max-w-lg text-l4-sm leading-relaxed text-text-secondary">
                从质控部门和客服区视角编辑共性问题与改进建议。防险表安装、验收及设备技术处理应按既定职责转交相关专业部门。
              </p>
              {caseSummary && (
                <div className="mt-3 flex flex-wrap items-center gap-3 text-l4-xs text-text-muted">
                  <span>当前纳入案例：<span className="font-bold text-text-primary">{caseSummary.included}</span>/{caseSummary.total} 例</span>
                  <span className="text-border-strong">|</span>
                  <span>重点 <span className="font-bold text-warning">{caseSummary.keyCases}</span> 例</span>
                  <span className="text-border-strong">|</span>
                  <span>典型 <span className="font-bold text-accent-strong">{caseSummary.typicalCases}</span> 例</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pt-1">
              {reportPeriod && (
                <span className="badge">{formatReportPeriod(reportPeriod)}</span>
              )}
              <Link
                href="/"
                className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-l4-xs text-text-muted transition hover:border-border-strong hover:text-text-secondary"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
                返回工作台
              </Link>
            </div>
          </div>
        </header>

        {/* ── Status messages ── */}
        {error && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-l4-sm text-danger">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
            {error}
          </div>
        )}
        {success && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-accent/20 bg-accent-soft px-4 py-3 text-l4-sm text-accent-strong">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>
            {success}
          </div>
        )}

        {/* ── Restore draft banner ── */}
        {restoreDraft && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-sky-400/20 bg-sky-400/5 px-5 py-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-sky-400"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            <div className="min-w-0 flex-1 text-l4-sm text-text-secondary">
              检测到上次未保存的草稿（{restoreDraft.rootCauses.length} 条共性问题 + {restoreDraft.improvements.length} 条改进建议）
            </div>
            <button onClick={handleRestoreDraft} className="shrink-0 rounded-lg bg-sky-400/20 px-3 py-1.5 text-l4-xs font-bold text-sky-300 transition hover:bg-sky-400/30" type="button">恢复草稿</button>
            <button onClick={handleClearDraft} className="shrink-0 rounded-lg border border-border-subtle px-3 py-1.5 text-l4-xs text-text-muted transition hover:border-border-strong" type="button">丢弃</button>
          </div>
        )}

        {/* ── Auto-save indicator ── */}
        {draftSavedAt && (
          <div className="mb-5 flex items-center gap-2 text-l4-xs text-text-muted">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>
            草稿已自动保存于 {draftSavedAt}
          </div>
        )}

        {/* ── Main Content ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">

          {/* ── Right sidebar: Preview & Actions (order-first on mobile) ── */}
          <div className="order-1 lg:order-2 lg:col-span-4 space-y-4">
            {/* Stats row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border-subtle bg-bg-panel p-3.5">
                <div className="text-l4-xs font-semibold uppercase tracking-wider text-text-muted">编辑中</div>
                <div className="mt-1 font-mono text-l3 font-bold text-text-primary">{totalEdited}</div>
                <div className="text-l4-xs text-text-muted">条内容</div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-bg-panel p-3.5">
                <div className="text-l4-xs font-semibold uppercase tracking-wider text-text-muted">正式版</div>
                <div className="mt-1 font-mono text-l3 font-bold text-text-primary">{totalOfficial}</div>
                <div className="text-l4-xs text-text-muted">条内容</div>
              </div>
            </div>

            {/* Official preview */}
            <OfficialPreviewCard data={official} confirmedAt={officialMeta?.confirmedAt} />

            {/* Draft info */}
            {hasDraft ? (
              <div className="rounded-xl border border-warning/15 bg-warning-soft/50 p-4">
                <div className="flex items-center gap-2">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-warning"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                  <span className="text-l4-sm font-bold text-warning">AI 初稿可用</span>
                </div>
                <p className="mt-1.5 text-l4-xs text-text-muted">
                  生成于 {draftMeta.generatedAt ? new Date(draftMeta.generatedAt).toLocaleString("zh-CN") : "未知"}
                </p>
                <button
                  onClick={handleUseDraft}
                  className="mt-3 w-full rounded-lg border border-warning/20 bg-warning/10 py-2 text-l4-xs font-bold text-warning transition hover:bg-warning/20"
                  type="button"
                >
                  使用初稿覆盖编辑区
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border-subtle p-4 text-center">
                <p className="text-l4-xs text-text-muted">暂无 AI 初稿</p>
                <p className="mt-1 text-l4-xs text-text-muted/60">请回到工作台点击「AI 初稿生成」</p>
              </div>
            )}

            {/* Restore button */}
            <button
              onClick={handleUseOfficial}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border-subtle py-2.5 text-l4-xs text-text-muted transition hover:border-border-strong hover:text-text-secondary"
              type="button"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
              恢复为当前正式内容
            </button>

            <button
              onClick={handlePolish}
              disabled={polishing || edited.rootCauses.length === 0 || edited.improvements.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-sky-400/25 bg-sky-400/10 py-2.5 text-l4-xs font-bold text-sky-300 transition hover:border-sky-400/45 hover:bg-sky-400/15 disabled:opacity-40"
              type="button"
            >
              {polishing ? "检查润色中..." : "检查并润色语句"}
            </button>
            <p className="-mt-2 px-1 text-l4-xs leading-relaxed text-text-muted">
              同时检查职责边界、动作词堆叠和病句。结果只进入编辑区，不会自动覆盖正式内容。
            </p>

            {/* Confirm button */}
            <button
              onClick={() => setShowConfirm(true)}
              disabled={edited.rootCauses.length === 0 || edited.improvements.length === 0}
              className="w-full rounded-xl bg-accent py-3 text-l4-sm font-bold text-bg-primary shadow-[0_0_20px_rgba(201,169,110,0.15)] transition-all hover:bg-accent-strong hover:shadow-[0_0_28px_rgba(201,169,110,0.25)] disabled:opacity-30 disabled:shadow-none"
              type="button"
            >
              确认用于汇报
            </button>
          </div>

          {/* ── Left: Editor (larger) ── */}
          <div className="order-2 lg:order-1 lg:col-span-8 space-y-5">
            <InsightSection
              title="第五章：共性问题归纳"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              }
              items={edited.rootCauses}
              onChange={(items) => setEdited({ ...edited, rootCauses: items })}
            />
            <InsightSection
              title="第六章：下一步改进措施"
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
              }
              items={edited.improvements}
              onChange={(items) => setEdited({ ...edited, improvements: items })}
            />
          </div>
        </div>
      </div>

      {/* ── Confirm dialog ── */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-bg-panel-strong p-6 shadow-[0_32px_64px_rgba(0,0,0,0.5)]">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-accent-strong"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>
            </div>
            <h3 className="text-l2 font-bold text-text-primary">确认写入正式数据？</h3>
            <p className="mt-2 text-l4-sm leading-relaxed text-text-secondary">
              写入后，第 5/6 章正式展示页将使用此内容。当前正式内容将被覆盖。
            </p>
            <div className="mt-3 flex items-center gap-3 text-l4-xs text-text-muted">
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                共性问题 {edited.rootCauses.length} 条
              </span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                改进建议 {edited.improvements.length} 条
              </span>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="rounded-lg border border-border-subtle px-4 py-2.5 text-l4-sm text-text-secondary transition hover:border-border-strong"
                type="button"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="rounded-lg bg-accent px-5 py-2.5 text-l4-sm font-bold text-bg-primary transition hover:bg-accent-strong disabled:opacity-50"
                type="button"
              >
                {saving ? "写入中..." : "确认写入"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
