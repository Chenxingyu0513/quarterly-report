"use client";

import { ArrowLeft, NotePencil, Trash, Eye, Check, X } from "@phosphor-icons/react";
import { STATUS_UI, RISK_UI } from "./knowledge-helpers";
import type { EntryDetail } from "./knowledge-types";

// ── Entry Detail View ─────────────────────────────────────────

export default function EntryDetailView({
  entry, onEdit, onDelete, onStatusChange, onBack,
}: {
  entry: EntryDetail;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: string) => void;
  onBack: () => void;
}) {
  const st = STATUS_UI[entry.status] || { label: entry.status, class: "bg-gray-500/20 text-gray-400" };
  const rk = entry.riskLevel ? RISK_UI[entry.riskLevel] : null;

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
