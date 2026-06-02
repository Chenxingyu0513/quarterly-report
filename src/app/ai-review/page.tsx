"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface InsightItem {
  title: string;
  desc: string;
}

interface InsightsData {
  rootCauses: InsightItem[];
  improvements: InsightItem[];
}

interface ApiResponse {
  official: InsightsData;
  officialMeta?: { confirmedAt?: string };
  draft: InsightsData | null;
  draftMeta?: { reportPeriod?: string; generatedAt?: string };
  reportPeriod?: string;
  caseSummary?: { total: number; included: number; keyCases: number; typicalCases: number };
}

function EditableCard({
  item,
  index,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}: {
  item: InsightItem;
  index: number;
  onChange: (item: InsightItem) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  return (
    <div className="group rounded-xl border border-border-subtle bg-bg-panel p-4 transition-all hover:border-border-strong hover:shadow-[0_4px_16px_rgba(0,0,0,0.15)]">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft font-mono text-l4-xs font-bold text-accent-strong">
            {index + 1}
          </span>
        </div>
        <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={onMoveUp}
            disabled={!canMoveUp}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition hover:bg-white/[0.06] hover:text-text-secondary disabled:opacity-20"
            type="button"
            title="上移"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 15l-6-6-6 6"/></svg>
          </button>
          <button
            onClick={onMoveDown}
            disabled={!canMoveDown}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition hover:bg-white/[0.06] hover:text-text-secondary disabled:opacity-20"
            type="button"
            title="下移"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <button
            onClick={onDelete}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition hover:bg-danger-soft hover:text-danger"
            type="button"
            title="删除"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
      <input
        type="text"
        value={item.title}
        onChange={(e) => onChange({ ...item, title: e.target.value })}
        className="mb-2.5 w-full rounded-lg border border-border-subtle bg-black/20 px-3.5 py-2.5 text-l4-sm font-bold text-text-primary outline-none transition-all focus:border-accent focus:shadow-[0_0_0_2px_rgba(201,169,110,0.1)]"
        placeholder="标题（20字以内）"
        maxLength={30}
      />
      <textarea
        value={item.desc}
        onChange={(e) => onChange({ ...item, desc: e.target.value })}
        className="w-full resize-none rounded-lg border border-border-subtle bg-black/20 px-3.5 py-2.5 text-l4-sm leading-relaxed text-text-secondary outline-none transition-all focus:border-accent focus:shadow-[0_0_0_2px_rgba(201,169,110,0.1)]"
        placeholder="描述（80-120字）"
        rows={3}
      />
    </div>
  );
}

function InsightSection({
  title,
  icon,
  items,
  onChange,
}: {
  title: string;
  icon: React.ReactNode;
  items: InsightItem[];
  onChange: (items: InsightItem[]) => void;
}) {
  const handleItemChange = (index: number, item: InsightItem) => {
    const newItems = [...items];
    newItems[index] = item;
    onChange(newItems);
  };

  const handleDelete = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newItems = [...items];
    [newItems[index - 1], newItems[index]] = [newItems[index], newItems[index - 1]];
    onChange(newItems);
  };

  const handleMoveDown = (index: number) => {
    if (index === items.length - 1) return;
    const newItems = [...items];
    [newItems[index], newItems[index + 1]] = [newItems[index + 1], newItems[index]];
    onChange(newItems);
  };

  const handleAdd = () => {
    onChange([...items, { title: "", desc: "" }]);
  };

  return (
    <div className="rounded-2xl border border-border-subtle bg-bg-panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
            {icon}
          </span>
          <div>
            <h3 className="text-l4-sm font-bold text-text-primary">{title}</h3>
            <p className="text-l4-xs text-text-muted">{items.length} 条</p>
          </div>
        </div>
        <button
          onClick={handleAdd}
          className="flex items-center gap-1.5 rounded-lg border border-accent/20 bg-accent-soft px-3 py-1.5 text-l4-xs font-bold text-accent-strong transition-all hover:border-accent/40 hover:shadow-[0_0_12px_rgba(201,169,110,0.1)]"
          type="button"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
          新增
        </button>
      </div>
      <div className="space-y-3">
        {items.map((item, index) => (
          <EditableCard
            key={index}
            item={item}
            index={index}
            onChange={(updated) => handleItemChange(index, updated)}
            onDelete={() => handleDelete(index)}
            onMoveUp={() => handleMoveUp(index)}
            onMoveDown={() => handleMoveDown(index)}
            canMoveUp={index > 0}
            canMoveDown={index < items.length - 1}
          />
        ))}
        {items.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-subtle py-10 text-center">
            <svg className="mb-3 text-text-muted" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="M9 15h6"/></svg>
            <p className="text-l4-sm text-text-muted">暂无内容</p>
            <p className="mt-1 text-l4-xs text-text-muted/60">点击上方「新增」添加</p>
          </div>
        )}
      </div>
    </div>
  );
}

function OfficialPreviewCard({ data, confirmedAt }: { data: InsightsData; confirmedAt?: string }) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-bg-panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gold-soft text-gold">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          </span>
          <h3 className="text-l4-sm font-bold text-text-primary">正式内容</h3>
        </div>
        {confirmedAt && (
          <span className="rounded-full bg-bg-panel-strong px-2.5 py-0.5 text-l4-xs text-text-muted">
            {new Date(confirmedAt).toLocaleString("zh-CN")}
          </span>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <div className="mb-2 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span className="text-l4-xs font-bold text-accent-strong">共性问题归纳</span>
          </div>
          {data.rootCauses.length > 0 ? (
            <ul className="space-y-1.5">
              {data.rootCauses.map((item, i) => (
                <li key={i} className="flex gap-2 text-l4-xs leading-relaxed">
                  <span className="shrink-0 font-mono text-text-muted">{i + 1}.</span>
                  <span className="text-text-secondary">{item.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-l4-xs text-text-muted/60">无正式内容</p>
          )}
        </div>

        <div className="h-px bg-border-subtle" />

        <div>
          <div className="mb-2 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            <span className="text-l4-xs font-bold text-gold">改进建议</span>
          </div>
          {data.improvements.length > 0 ? (
            <ul className="space-y-1.5">
              {data.improvements.map((item, i) => (
                <li key={i} className="flex gap-2 text-l4-xs leading-relaxed">
                  <span className="shrink-0 font-mono text-text-muted">{i + 1}.</span>
                  <span className="text-text-secondary">{item.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-l4-xs text-text-muted/60">无正式内容</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AiReviewPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
          setEdited(data.draft || data.official);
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
      setSuccess(`已确认写入正式数据`);
      setShowConfirm(false);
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
    <main className="h-screen overflow-y-auto bg-bg-primary ws-scrollbar">
      <div className="mx-auto max-w-[1400px] px-6 py-8">

        {/* ── Header ── */}
        <header className="mb-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="section-kicker">AI 内容编辑</div>
              <h1 className="text-l1 font-bold leading-tight tracking-tight text-text-primary">
                第五、六章内容确认
              </h1>
              <p className="mt-2 max-w-lg text-l4-sm leading-relaxed text-text-secondary">
                编辑并确认 AI 生成的共性问题归纳与改进建议，确认后将写入正式汇报数据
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
                <span className="badge">{reportPeriod}</span>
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
