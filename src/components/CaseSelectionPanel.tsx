"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, X } from "@phosphor-icons/react";

type CaseId = string | number;
type FilterCategory = "all" | "key" | "typical";
type SelectionField = "isIncluded" | "isKeyCase" | "isTypical";

interface CaseInfo {
  id: CaseId;
  registrationNumber: string;
  customerName: string;
  area: string;
  problemType: string;
  waterVolume: number | null;
  waterVolumeStatus: string;
  isKeyCase: boolean;
  isTypicalCase: boolean;
  includedInReport: boolean;
  photos: number;
}

interface SelectionState {
  isIncluded: boolean;
  isKeyCase: boolean;
  isTypical: boolean;
}

function initialSelection(item: CaseInfo): SelectionState {
  return {
    isIncluded: item.includedInReport,
    isKeyCase: item.isKeyCase,
    isTypical: item.isTypicalCase,
  };
}

function sameSelection(left: SelectionState, right: SelectionState) {
  return (
    left.isIncluded === right.isIncluded &&
    left.isKeyCase === right.isKeyCase &&
    left.isTypical === right.isTypical
  );
}

export default function CaseSelectionPanel({ onSaved }: { onSaved?: () => void | Promise<void> }) {
  const [cases, setCases] = useState<CaseInfo[]>([]);
  const [reportPeriod, setReportPeriod] = useState("");
  const [reportPeriodTitle, setReportPeriodTitle] = useState("");
  const [filter, setFilter] = useState<FilterCategory>("all");
  const [drafts, setDrafts] = useState<Map<string, SelectionState>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const loadCases = useCallback(async () => {
    const response = await fetch("/api/workstation/cases", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "加载案例失败");
    }
    setCases(data.cases || []);
    setReportPeriod(data.reportPeriod || "");
    setReportPeriodTitle(data.reportPeriodTitle || data.reportPeriod || "");
    setDrafts(new Map());
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/workstation/cases", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "加载案例失败");
        }
        if (cancelled) return;
        setCases(data.cases || []);
        setReportPeriod(data.reportPeriod || "");
        setReportPeriodTitle(data.reportPeriodTitle || data.reportPeriod || "");
        setDrafts(new Map());
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setSavedMsg(error instanceof Error ? error.message : "加载案例失败");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const getSelection = useCallback(
    (item: CaseInfo): SelectionState =>
      drafts.get(String(item.id)) || initialSelection(item),
    [drafts],
  );

  const updateSelection = (
    item: CaseInfo,
    field: SelectionField,
    value: boolean,
  ) => {
    setDrafts((previous) => {
      const next = new Map(previous);
      const key = String(item.id);
      const updated = { ...getSelection(item), [field]: value };
      if (sameSelection(updated, initialSelection(item))) {
        next.delete(key);
      } else {
        next.set(key, updated);
      }
      return next;
    });
    setSavedMsg("");
  };

  const effectiveCases = useMemo(
    () =>
      cases.map((item) => ({
        item,
        selection: getSelection(item),
      })),
    [cases, getSelection],
  );

  const filteredCases = effectiveCases.filter(({ selection }) => {
    if (filter === "key") return selection.isKeyCase;
    if (filter === "typical") return selection.isTypical;
    return true;
  });

  const setAllFiltered = (value: boolean) => {
    setDrafts((previous) => {
      const next = new Map(previous);
      for (const { item, selection } of filteredCases) {
        const updated = { ...selection, isIncluded: value };
        const key = String(item.id);
        if (sameSelection(updated, initialSelection(item))) {
          next.delete(key);
        } else {
          next.set(key, updated);
        }
      }
      return next;
    });
    setSavedMsg("");
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg("");
    try {
      const selectedCases = cases
        .filter((item) => drafts.has(String(item.id)))
        .map((item) => ({ id: item.id, ...getSelection(item) }));
      const response = await fetch("/api/workstation/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ reportPeriod, selectedCases }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "保存失败");
      }
      await loadCases();
      await onSaved?.();
      setSavedMsg(
        data.updated > 0
          ? `已确认本期选择，更新 ${data.updated} 条案例`
          : "已确认本期选择，后续 AI 将以当前结果为准",
      );
    } catch (error: unknown) {
      setSavedMsg(error instanceof Error ? `保存失败：${error.message}` : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-border-subtle bg-bg-panel p-8 text-center">
        <div className="mx-auto mb-3 h-5 w-5 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
        <p className="text-l4-sm text-text-muted">加载案例数据...</p>
      </div>
    );
  }

  if (cases.length === 0) {
    return (
      <div className="rounded-2xl border border-border-subtle bg-bg-panel p-8 text-center">
        <h3 className="text-l4-sm font-bold text-text-primary">暂无案例数据</h3>
        <p className="mt-1 text-l4-xs text-text-muted">{savedMsg || "请先同步案例数据"}</p>
      </div>
    );
  }

  const keyCount = effectiveCases.filter(({ selection }) => selection.isKeyCase).length;
  const typicalCount = effectiveCases.filter(({ selection }) => selection.isTypical).length;
  const includedCount = filteredCases.filter(
    ({ selection }) => selection.isIncluded,
  ).length;

  return (
    <div className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip label="全部" count={cases.length} active={filter === "all"} onClick={() => setFilter("all")} />
          <FilterChip label="重点" count={keyCount} active={filter === "key"} onClick={() => setFilter("key")} />
          <FilterChip label="典型" count={typicalCount} active={filter === "typical"} onClick={() => setFilter("typical")} />
          <span className="mx-1 h-4 w-px bg-border-subtle" />
          <button type="button" onClick={() => setAllFiltered(true)} className="rounded-lg bg-accent-soft px-3 py-1.5 text-l4-xs font-bold text-accent-strong transition-all hover:bg-accent hover:text-bg-primary">
            全部纳入
          </button>
          <button type="button" onClick={() => setAllFiltered(false)} className="rounded-lg bg-danger-soft px-3 py-1.5 text-l4-xs font-bold text-danger transition-all hover:bg-danger hover:text-white">
            全部排除
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {savedMsg && (
            <span className={`text-l4-xs font-bold ${savedMsg.includes("失败") ? "text-danger" : "text-accent-strong"}`}>
              {savedMsg}
            </span>
          )}
          <span className={`rounded-full px-2.5 py-0.5 text-l4-xs font-bold ${
            drafts.size > 0
              ? "bg-warning-soft text-warning"
              : "bg-white/[0.05] text-text-muted"
          }`}>
            {drafts.size > 0 ? `${drafts.size} 处未确认` : "当前无改动"}
          </span>
          <span title={reportPeriod} className="w-40 truncate rounded-lg border border-border-subtle bg-black/20 px-3.5 py-2 text-l4-sm text-text-primary">
            {reportPeriodTitle}
          </span>
          <button onClick={handleSave} disabled={saving} className="rounded-lg bg-accent px-5 py-2 text-l4-sm font-bold text-bg-primary transition-all hover:bg-accent-strong hover:shadow-[0_0_16px_rgba(113,247,167,0.25)] disabled:opacity-40" type="button">
            {saving ? "确认中..." : drafts.size > 0 ? "确认并保存" : "确认本期选择"}
          </button>
        </div>
      </div>

      <div className="max-h-[55vh] overflow-auto ws-scrollbar">
        <table className="case-table w-full min-w-[1040px] text-l4-sm">
          <thead>
            <tr className="text-l4-xs uppercase tracking-wider text-text-muted">
              <th className="px-4 py-3 text-left font-semibold">#</th>
              <th className="px-4 py-3 text-left font-semibold">注册号</th>
              <th className="px-4 py-3 text-left font-semibold">户名</th>
              <th className="px-4 py-3 text-left font-semibold">客服区</th>
              <th className="px-4 py-3 text-left font-semibold">问题类型</th>
              <th className="px-4 py-3 text-right font-semibold">水量</th>
              <th className="px-3 py-3 text-center font-semibold">纳入</th>
              <th className="px-3 py-3 text-center font-semibold">重点</th>
              <th className="px-3 py-3 text-center font-semibold">典型</th>
            </tr>
          </thead>
          <tbody>
            {filteredCases.map(({ item, selection }, index) => {
              const hasChange = drafts.has(String(item.id));
              return (
                <tr key={item.id} className={`transition-all ${hasChange ? "bg-warning-soft/40 ring-1 ring-inset ring-warning/20" : "hover:bg-white/[0.03]"}`}>
                  <td className="px-4 py-2.5 font-mono text-l4-xs text-text-muted">{index + 1}</td>
                  <td className="px-4 py-2.5 font-mono text-l4-xs text-text-secondary">{item.registrationNumber}</td>
                  <td className="max-w-[200px] truncate px-4 py-2.5 text-text-primary" title={item.customerName}>{item.customerName}</td>
                  <td className="px-4 py-2.5 text-l4-xs text-text-secondary">{item.area}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-l4-xs font-bold text-accent-strong">{item.problemType}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-l4-xs text-text-secondary" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {item.waterVolume != null ? item.waterVolume.toLocaleString() : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <StateToggle checked={selection.isIncluded} label="纳入" tone="include" onChange={(value) => updateSelection(item, "isIncluded", value)} />
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <StateToggle checked={selection.isKeyCase} label="重点" tone="key" onChange={(value) => updateSelection(item, "isKeyCase", value)} />
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <StateToggle checked={selection.isTypical} label="典型" tone="typical" onChange={(value) => updateSelection(item, "isTypical", value)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3 text-l4-sm text-text-muted">
        <span>共 {filteredCases.length} 例 · 纳入 {includedCount} 例 · 排除 {filteredCases.length - includedCount} 例</span>
        <span className="font-mono">
          重点 {effectiveCases.filter(({ selection }) => selection.isKeyCase && selection.isIncluded).length}/{keyCount}
          {" · "}
          典型 {effectiveCases.filter(({ selection }) => selection.isTypical && selection.isIncluded).length}/{typicalCount}
        </span>
      </div>
    </div>
  );
}

function FilterChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-l4-sm font-bold transition-all ${active ? "bg-accent-soft text-accent-strong ring-1 ring-accent/30" : "text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"}`}>
      {label}
      <span className={`rounded-full px-2 py-0.5 text-l4-xs font-mono ${active ? "bg-accent/20 text-accent-strong" : "bg-bg-panel-strong text-text-muted"}`}>{count}</span>
    </button>
  );
}

function StateToggle({
  checked,
  label,
  tone,
  onChange,
}: {
  checked: boolean;
  label: string;
  tone: "include" | "key" | "typical";
  onChange: (value: boolean) => void;
}) {
  const checkedClass = {
    include: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 shadow-[0_0_12px_rgba(88,197,139,0.18)]",
    key: "border-accent/35 bg-accent-soft text-accent-strong",
    typical: "border-accent/35 bg-accent-soft text-accent-strong",
  }[tone];
  const offClass = tone === "include"
    ? "border-red-400/35 bg-red-500/12 text-red-300"
    : "border-border-subtle bg-bg-panel-strong text-text-muted hover:text-text-secondary";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${label}：${checked ? "是" : "否"}`}
      onClick={() => onChange(!checked)}
      className={`inline-flex min-w-12 items-center justify-center rounded-md border px-2 py-1 text-l4-xs font-bold transition-all ${
        checked ? checkedClass : offClass
      }`}
    >
      {tone === "include" ? (
        checked ? <><Check size={13} weight="bold" />纳入</> : <><X size={13} weight="bold" />排除</>
      ) : checked ? "是" : "否"}
    </button>
  );
}
