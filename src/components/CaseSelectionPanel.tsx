"use client";

import { useEffect, useState } from "react";

interface CaseInfo {
  id: number;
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

type FilterCategory = "all" | "key" | "typical";

export default function CaseSelectionPanel() {
  const [cases, setCases] = useState<CaseInfo[]>([]);
  const [reportPeriod, setReportPeriod] = useState("");
  const [filter, setFilter] = useState<FilterCategory>("all");
  const [localInclusion, setLocalInclusion] = useState<Map<number, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/workstation/cases")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setCases(data.cases || []);
        setReportPeriod(data.reportPeriod || "");
        setLocalInclusion(new Map());
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isIncluded = (id: number): boolean => {
    if (localInclusion.has(id)) return localInclusion.get(id)!;
    const c = cases.find((c) => c.id === id);
    return c?.includedInReport ?? true;
  };

  const setIncluded = (id: number, value: boolean) => {
    setLocalInclusion((prev) => {
      const next = new Map(prev);
      next.set(id, value);
      return next;
    });
    setSavedMsg("");
  };

  const setAllFiltered = (value: boolean) => {
    setLocalInclusion((prev) => {
      const next = new Map(prev);
      for (const c of filteredCases) {
        next.set(c.id, value);
      }
      return next;
    });
    setSavedMsg("");
  };

  const filteredCases = cases.filter((c) => {
    if (filter === "key") return c.isKeyCase;
    if (filter === "typical") return c.isTypicalCase;
    return true;
  });

  const keyCount = cases.filter((c) => c.isKeyCase).length;
  const typicalCount = cases.filter((c) => c.isTypicalCase).length;
  const includedCount = filteredCases.filter((c) => isIncluded(c.id)).length;

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg("");
    try {
      const selectedCases = Array.from(localInclusion.entries()).map(([id, included]) => ({
        id,
        included,
      }));
      const res = await fetch("/api/workstation/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ reportPeriod, selectedCases }),
      });
      const data = await res.json();
      if (data.success) {
        setSavedMsg(`已保存${data.updated > 0 ? `，更新 ${data.updated} 条` : ""}`);
        setLocalInclusion(new Map());
        const reloadRes = await fetch("/api/workstation/cases");
        if (reloadRes.ok) {
          const reloaded = await reloadRes.json();
          setCases(reloaded.cases || []);
          setReportPeriod(reloaded.reportPeriod || "");
        }
      } else {
        setSavedMsg(`保存失败：${data.error}`);
      }
    } catch {
      setSavedMsg("保存失败");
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
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-bg-panel-strong text-text-muted">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></svg>
        </div>
        <h3 className="text-l4-sm font-bold text-text-primary">暂无案例数据</h3>
        <p className="mt-1 text-l4-xs text-text-muted">
          请先完成上方「数据准备」步骤同步案例
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-panel">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-3.5">
        <div className="flex items-center gap-1.5">
          <FilterChip
            label="全部"
            count={cases.length}
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />
          <FilterChip
            label="重点"
            count={keyCount}
            active={filter === "key"}
            onClick={() => setFilter("key")}
          />
          <FilterChip
            label="典型"
            count={typicalCount}
            active={filter === "typical"}
            onClick={() => setFilter("typical")}
          />
          <span className="mx-1 h-4 w-px bg-border-subtle" />
          <button
            type="button"
            onClick={() => setAllFiltered(true)}
            className="rounded-lg bg-accent-soft px-3 py-1.5 text-l4-xs font-bold text-accent-strong transition-all hover:bg-accent hover:text-bg-primary"
          >
            全部纳入
          </button>
          <button
            type="button"
            onClick={() => setAllFiltered(false)}
            className="rounded-lg bg-danger-soft px-3 py-1.5 text-l4-xs font-bold text-danger transition-all hover:bg-danger hover:text-white"
          >
            全部排除
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {savedMsg && (
            <span className={`text-l4-xs font-bold ${savedMsg.includes("失败") ? "text-danger" : "text-accent-strong"}`}>
              {savedMsg}
            </span>
          )}
          {localInclusion.size > 0 && (
            <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-l4-xs font-bold text-warning">
              {localInclusion.size} 处未保存
            </span>
          )}
          <input
            type="text"
            value={reportPeriod}
            onChange={(e) => { setReportPeriod(e.target.value); setSavedMsg(""); }}
            placeholder="汇报期次"
            className="w-40 rounded-lg border border-border-subtle bg-black/20 px-3.5 py-2 text-l4-sm text-text-primary outline-none transition focus:border-accent"
          />
          <button
            onClick={handleSave}
            disabled={saving || localInclusion.size === 0}
            className="rounded-lg bg-accent px-5 py-2 text-l4-sm font-bold text-bg-primary transition-all hover:bg-accent-strong hover:shadow-[0_0_16px_rgba(201,169,110,0.25)] disabled:opacity-40"
            type="button"
          >
            {saving ? "保存中..." : "保存修改"}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="max-h-[55vh] overflow-y-auto ws-scrollbar">
        <table className="case-table w-full text-l4-sm">
          <thead>
            <tr className="text-l4-xs uppercase tracking-wider text-text-muted">
              <th className="px-4 py-3 text-left font-semibold">#</th>
              <th className="px-4 py-3 text-left font-semibold">注册号</th>
              <th className="px-4 py-3 text-left font-semibold">户名</th>
              <th className="px-4 py-3 text-left font-semibold">客服区</th>
              <th className="px-4 py-3 text-left font-semibold">问题类型</th>
              <th className="px-4 py-3 text-right font-semibold">水量</th>
              <th className="px-4 py-3 text-center font-semibold">纳入汇报</th>
            </tr>
          </thead>
          <tbody>
            {filteredCases.map((c) => {
              const included = isIncluded(c.id);
              const hasChange = localInclusion.has(c.id);
              return (
                <tr
                  key={c.id}
                  className={`transition-all ${hasChange ? "bg-warning-soft/40 ring-1 ring-inset ring-warning/20" : "hover:bg-white/[0.03]"}`}
                >
                  <td className="px-4 py-2.5 font-mono text-l4-xs text-text-muted">{c.id}</td>
                  <td className="px-4 py-2.5 font-mono text-l4-xs text-text-secondary">
                    {c.registrationNumber}
                  </td>
                  <td
                    className="max-w-[200px] truncate px-4 py-2.5 text-text-primary"
                    title={c.customerName}
                  >
                    {c.customerName}
                  </td>
                  <td className="px-4 py-2.5 text-l4-xs text-text-secondary">{c.area}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-l4-xs font-bold text-accent-strong">
                      {c.problemType}
                    </span>
                  </td>
                  <td
                    className="px-4 py-2.5 text-right font-mono text-l4-xs text-text-secondary"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {c.waterVolume != null ? c.waterVolume.toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-center gap-4">
                      <RadioBtn
                        name={`case-${c.id}`}
                        checked={included === true}
                        onChange={() => setIncluded(c.id, true)}
                        label="纳入"
                      />
                      <RadioBtn
                        name={`case-${c.id}`}
                        checked={included === false}
                        onChange={() => setIncluded(c.id, false)}
                        label="排除"
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer stats */}
      <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3 text-l4-sm text-text-muted">
        <span>
          共 {filteredCases.length} 例 · 纳入 {includedCount} 例 · 排除 {filteredCases.length - includedCount} 例
        </span>
        <span className="font-mono">
          重点 {cases.filter((c) => c.isKeyCase && isIncluded(c.id)).length}/{keyCasesCount(cases)} · 典型 {cases.filter((c) => c.isTypicalCase && isIncluded(c.id)).length}/{typicalCount}
        </span>
      </div>
    </div>
  );
}

function keyCasesCount(cases: CaseInfo[]) {
  return cases.filter((c) => c.isKeyCase).length;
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
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-l4-sm font-bold transition-all ${
        active
          ? "bg-accent-soft text-accent-strong ring-1 ring-accent/30"
          : "text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"
      }`}
    >
      {label}
      <span
        className={`rounded-full px-2 py-0.5 text-l4-xs font-mono ${
          active ? "bg-accent/20 text-accent-strong" : "bg-bg-panel-strong text-text-muted"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function RadioBtn({
  name,
  checked,
  onChange,
  label,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  const isInclude = label === "纳入";
  return (
    <label className="flex cursor-pointer items-center gap-2 text-l4-sm">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="radio-accent"
      />
      <span className={`rounded-md px-2 py-0.5 font-bold transition-all ${
        checked
          ? isInclude
            ? "bg-accent-soft text-accent-strong"
            : "bg-danger-soft text-danger"
          : "text-text-muted hover:text-text-secondary"
      }`}>
        {label}
      </span>
    </label>
  );
}
