"use client";

import { useState, useCallback } from "react";
import { ArrowLeft, NotePencil, Trash, Eye, Check, X, ClockCounterClockwise, ArrowCounterClockwise } from "@phosphor-icons/react";
import { STATUS_UI, RISK_UI } from "./knowledge-helpers";
import type { EntryDetail, VersionSummary, VersionDetail } from "./knowledge-types";
import { knowledgeEntryApiPath } from "@/lib/knowledge-slug";

// ── Entry Detail View ─────────────────────────────────────────

export default function EntryDetailView({
  entry, onEdit, onDelete, onStatusChange, onBack, onEntryUpdated,
}: {
  entry: EntryDetail;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: string) => void;
  onBack: () => void;
  onEntryUpdated: () => void;
}) {
  const st = STATUS_UI[entry.status] || { label: entry.status, class: "bg-gray-500/20 text-gray-400" };
  const rk = entry.riskLevel ? RISK_UI[entry.riskLevel] : null;

  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<VersionDetail | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<string | null>(null);
  const [rollbackLoading, setRollbackLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const fetchVersions = useCallback(async () => {
    setVersionsLoading(true);
    try {
      const res = await fetch(knowledgeEntryApiPath(entry.slug, "/versions"));
      const data = await res.json();
      if (data.versions) setVersions(data.versions);
    } catch { /* ignore */ }
    setVersionsLoading(false);
  }, [entry.slug]);

  const handleShowVersions = async () => {
    if (!showVersions) {
      await fetchVersions();
    }
    setShowVersions(!showVersions);
    setSelectedVersion(null);
    setRollbackTarget(null);
  };

  const handleViewVersion = async (versionId: string) => {
    try {
      const res = await fetch(knowledgeEntryApiPath(entry.slug, `/versions/${encodeURIComponent(versionId)}`));
      const data = await res.json();
      if (data.version) setSelectedVersion(data.version);
    } catch { /* ignore */ }
  };

  const handleRollback = async () => {
    if (!rollbackTarget) return;
    setRollbackLoading(true);
    setMessage(null);
    try {
      const res = await fetch(knowledgeEntryApiPath(entry.slug, "/rollback"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId: rollbackTarget }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage("回滚成功");
        setShowVersions(false);
        setRollbackTarget(null);
        onEntryUpdated();
      } else {
        setMessage(data.error || "回滚失败");
      }
    } catch {
      setMessage("回滚请求失败");
    }
    setRollbackLoading(false);
  };

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-4 flex items-center gap-1 text-sm text-gray-500 transition-colors hover:text-gray-300"
      >
        <ArrowLeft size={14} /> 返回列表
      </button>

      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-gray-100">{entry.name}</h2>
            {entry.aliases.length > 0 && (
              <p className="mt-1 text-sm text-gray-500">别名: {entry.aliases.join("、")}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={handleShowVersions}
              className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                showVersions
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                  : "border-white/10 text-gray-400 hover:bg-white/[0.04] hover:text-gray-200"
              }`}
            >
              <ClockCounterClockwise size={13} />
              历史 {versions.length > 0 && `(${versions.length})`}
            </button>
            <button
              onClick={onEdit}
              className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-400 transition-colors hover:bg-white/[0.04] hover:text-gray-200"
            >
              <NotePencil size={13} /> 编辑
            </button>
            <button
              onClick={onDelete}
              className="flex items-center gap-1 rounded-lg border border-red-500/20 px-3 py-1.5 text-xs text-red-400 transition-colors hover:bg-red-500/10"
            >
              <Trash size={13} /> 删除
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className={`rounded px-2 py-0.5 text-xs ${st.class}`}>{st.label}</span>
          {rk && <span className={`rounded px-2 py-0.5 text-xs ${rk.class}`}>{rk.label}</span>}
          <span className="rounded bg-white/[0.04] px-2 py-0.5 text-xs text-gray-500">v{entry.version}</span>
          <span className="rounded bg-white/[0.04] px-2 py-0.5 text-xs text-gray-500">{entry.categoryName}</span>
        </div>
      </div>

      {/* Status actions */}
      {entry.status !== "published" && entry.status !== "retired" && (
        <div className="mb-6 flex gap-2">
          {entry.status === "draft" && (
            <button onClick={() => onStatusChange("review")}
              className="flex items-center gap-1 rounded-lg bg-blue-500/20 px-3 py-1.5 text-xs text-blue-400 transition-colors hover:bg-blue-500/30">
              <Eye size={13} /> 提交审核
            </button>
          )}
          {entry.status === "review" && (
            <>
              <button onClick={() => onStatusChange("published")}
                className="flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs text-emerald-400 transition-colors hover:bg-emerald-500/30">
                <Check size={13} /> 通过发布
              </button>
              <button onClick={() => onStatusChange("draft")}
                className="flex items-center gap-1 rounded-lg bg-yellow-500/20 px-3 py-1.5 text-xs text-yellow-400 transition-colors hover:bg-yellow-500/30">
                <X size={13} /> 退回草稿
              </button>
            </>
          )}
        </div>
      )}
      {/* Published/Retired toggle switch */}
      {(entry.status === "published" || entry.status === "retired") && (
        <div className="mb-6 flex items-center gap-3">
          <button
            onClick={() => onStatusChange(entry.status === "published" ? "retired" : "published")}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              entry.status === "published" ? "bg-emerald-500" : "bg-gray-600"
            }`}
          >
            <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
              entry.status === "published" ? "translate-x-6" : "translate-x-1"
            }`} />
          </button>
          <span className="text-xs text-gray-400">
            {entry.status === "published" ? "已发布" : "已停用"}
          </span>
          <span className="text-[10px] text-gray-600">
            {entry.status === "published" ? "点击切换为停用" : "点击重新发布"}
          </span>
        </div>
      )}

      {/* Version history panel */}
      {showVersions && (
        <div className="mb-6 rounded-lg border border-amber-500/10 bg-amber-500/[0.03] p-4">
          <h3 className="mb-3 text-sm font-medium text-gray-300">版本历史</h3>
          {versionsLoading ? (
            <p className="text-xs text-gray-600">加载中...</p>
          ) : versions.length === 0 ? (
            <p className="text-xs text-gray-600">暂无历史版本</p>
          ) : (
            <div className="max-h-48 space-y-1 overflow-auto">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.04] px-3 py-2"
                >
                  <button
                    onClick={() => handleViewVersion(v.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="text-xs text-gray-400">v{v.version}</span>
                    <span className="ml-3 text-xs text-gray-500">
                      {v.changeReason || v.name}
                    </span>
                    <span className="ml-3 text-[10px] text-gray-600">
                      {new Date(v.createdAt).toLocaleString("zh-CN")}
                    </span>
                  </button>
                  <button
                    onClick={() => setRollbackTarget(rollbackTarget === v.id ? null : v.id)}
                    className={`ml-2 flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[10px] transition-colors ${
                      rollbackTarget === v.id
                        ? "bg-amber-500/20 text-amber-300"
                        : "text-gray-600 hover:text-amber-400"
                    }`}
                  >
                    <ArrowCounterClockwise size={11} />
                    回滚到此版本
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Rollback confirmation */}
          {rollbackTarget && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2">
              <span className="text-xs text-amber-300">
                确认回滚到 v{versions.find((v) => v.id === rollbackTarget)?.version}？当前内容将保存为历史版本。
              </span>
              <button
                onClick={handleRollback}
                disabled={rollbackLoading}
                className="rounded bg-amber-500/30 px-2 py-1 text-[10px] text-amber-200 transition-colors hover:bg-amber-500/40 disabled:opacity-50"
              >
                {rollbackLoading ? "回滚中..." : "确认回滚"}
              </button>
              <button
                onClick={() => setRollbackTarget(null)}
                className="rounded px-2 py-1 text-[10px] text-gray-500 transition-colors hover:text-gray-300"
              >
                取消
              </button>
            </div>
          )}

          {/* Version detail preview */}
          {selectedVersion && (
            <div className="mt-3 rounded-lg border border-white/[0.06] bg-black/30 p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-xs text-gray-400">v{selectedVersion.version}</span>
                {selectedVersion.changeReason && (
                  <span className="text-[10px] text-gray-600">— {selectedVersion.changeReason}</span>
                )}
                <button
                  onClick={() => setSelectedVersion(null)}
                  className="ml-auto text-[10px] text-gray-600 hover:text-gray-400"
                >
                  收起
                </button>
              </div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-gray-400">
                {selectedVersion.content.slice(0, 2000)}
                {selectedVersion.content.length > 2000 && "\n...(内容过长，已截断)"}
              </pre>
            </div>
          )}
        </div>
      )}

      {message && (
        <div className={`mb-4 rounded-lg px-3 py-2 text-xs ${
          message.includes("成功") ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
        }`}>
          {message}
        </div>
      )}

      <div className="rounded-lg border border-white/[0.06] bg-black/20 p-4">
        <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-gray-300">
          {entry.content}
        </pre>
      </div>

      {/* Structured data */}
      {entry.structuredData ? (
        <details className="mt-4">
          <summary className="cursor-pointer text-xs text-gray-600 hover:text-gray-400">
            结构化数据
          </summary>
          <pre className="mt-2 max-h-60 overflow-auto rounded-lg border border-white/[0.04] bg-black/30 p-3 text-xs text-gray-500">
            {JSON.stringify(entry.structuredData, null, 2)}
          </pre>
        </details>
      ) : null}

      {entry.changeReason && (
        <p className="mt-4 text-xs text-gray-600">变更原因: {entry.changeReason}</p>
      )}
    </div>
  );
}
