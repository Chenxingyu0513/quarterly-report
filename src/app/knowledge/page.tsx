"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpenText,
  Plus,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import CategorySidebar from "../../components/CategorySidebar";
import EntryList from "../../components/EntryList";
import EntryDetailView from "../../components/EntryDetailView";
import EntryEditor from "../../components/EntryEditor";
import type { Category, EntrySummary, EntryDetail } from "../../components/knowledge-types";
import { STATUS_UI } from "../../components/knowledge-helpers";
import { knowledgeEntryApiPath } from "../../lib/knowledge-slug";

// ── Main Page ─────────────────────────────────────────────────

export default function KnowledgePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [entries, setEntries] = useState<EntrySummary[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<string | null>(null);
  const [entryDetail, setEntryDetail] = useState<EntryDetail | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: "", type: "info" as "info" | "error" });
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());

  const showMsg = (text: string, type: "info" | "error" = "info") => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: "", type: "info" }), 3000);
  };

  // Load categories
  useEffect(() => {
    fetch("/api/knowledge/categories")
      .then((r) => r.json())
      .then((data) => setCategories(data.categories || []))
      .catch(() => showMsg("分类加载失败", "error"))
      .finally(() => setLoading(false));
  }, []);

  // Load entries
  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCategory) params.set("category", selectedCategory);
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    fetch(`/api/knowledge/entries?${params}`)
      .then((r) => r.json())
      .then((data) => setEntries(data.entries || []))
      .catch(() => showMsg("条目加载失败", "error"));
  }, [selectedCategory, searchQuery]);

  // Load entry detail when selected entry changes
  const loadEntryDetail = useCallback((slug: string) => {
    fetch(knowledgeEntryApiPath(slug))
      .then((r) => r.json())
      .then((data) => {
        setEntryDetail(data.entry || null);
        setShowEditor(false);
      })
      .catch(() => showMsg("条目详情加载失败", "error"));
  }, []);

  useEffect(() => {
    if (!selectedEntry) return;
    loadEntryDetail(selectedEntry);
  }, [selectedEntry, loadEntryDetail]);

  const handleSelectEntry = (slug: string) => {
    setSelectedEntry(slug);
    setEntryDetail(null);
  };

  const handleCategorySelect = (slug: string | null) => {
    setSelectedCategory(slug);
    setSelectedEntry(null);
    setEntryDetail(null);
  };

  const handleSave = async (data: Record<string, unknown>) => {
    const isNew = !entryDetail;
    const url = isNew ? "/api/knowledge/entries" : knowledgeEntryApiPath(entryDetail!.slug);
    const method = isNew ? "POST" : "PUT";

    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || "保存失败");

      setShowEditor(false);
      // Reload list
      const params = new URLSearchParams();
      if (selectedCategory) params.set("category", selectedCategory);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const listR = await fetch(`/api/knowledge/entries?${params}`);
      const listData = await listR.json();
      setEntries(listData.entries || []);
      // Reload detail if editing
      if (!isNew && listData.entries?.length > 0) {
        const detailR = await fetch(knowledgeEntryApiPath(entryDetail!.slug));
        const detailData = await detailR.json();
        setEntryDetail(detailData.entry || null);
      }
      showMsg(isNew ? "条目已创建" : "条目已更新");
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "保存失败", "error");
    }
  };

  const handleDelete = async () => {
    if (!entryDetail || !confirm(`确定删除「${entryDetail.name}」？`)) return;
    try {
      const r = await fetch(knowledgeEntryApiPath(entryDetail.slug), { method: "DELETE" });
      if (!r.ok) throw new Error("删除失败");
      setSelectedEntry(null);
      setEntryDetail(null);
      showMsg("条目已删除");
    } catch { showMsg("删除失败", "error"); }
  };

  const handleStatusChange = async (status: string) => {
    if (!entryDetail) return;
    try {
      const r = await fetch(knowledgeEntryApiPath(entryDetail.slug, "/status"), {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      if (!r.ok) throw new Error("状态更新失败");
      // Reload detail
      const detailR = await fetch(knowledgeEntryApiPath(entryDetail.slug));
      const detailData = await detailR.json();
      setEntryDetail(detailData.entry || null);
      showMsg(`状态已更新为「${STATUS_UI[status]?.label || status}」`);
    } catch { showMsg("状态更新失败", "error"); }
  };

  const handleBatchAction = async (action: "published" | "retired" | "delete") => {
    const slugs = Array.from(selectedSlugs);
    if (slugs.length === 0) return;

    if (action === "delete") {
      if (!confirm(`确定删除选中的 ${slugs.length} 个条目？此操作不可撤销。`)) return;
    } else {
      const label = action === "published" ? "发布" : "停用";
      if (!confirm(`确定将选中的 ${slugs.length} 个条目${label}？`)) return;
    }

    try {
      const r = await fetch("/api/knowledge/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: action === "delete" ? "delete" : "status",
          slugs,
          ...(action !== "delete" ? { status: action } : {}),
        }),
      });
      if (!r.ok) throw new Error("批量操作失败");
      setSelectedSlugs(new Set());
      showMsg(action === "delete" ? `已删除 ${slugs.length} 个条目` : `已更新 ${slugs.length} 个条目状态`);
      // Reload entries
      const params = new URLSearchParams();
      if (selectedCategory) params.set("category", selectedCategory);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const listR = await fetch(`/api/knowledge/entries?${params}`);
      const listData = await listR.json();
      setEntries(listData.entries || []);
      // Clear detail view if selected entry was batch-deleted
      if (action === "delete" && selectedEntry && slugs.includes(selectedEntry)) {
        setSelectedEntry(null);
        setEntryDetail(null);
      }
    } catch {
      showMsg("批量操作失败", "error");
    }
  };

  const handleToggleSelect = (slug: string) => {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1014]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1014] text-gray-100">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-white/[0.04] px-6 py-3">
        <div className="flex items-center gap-3">
          <BookOpenText size={18} className="text-teal-400" />
          <h1 className="text-sm font-semibold">知识库管理</h1>
          {message.text && (
            <span className={`text-xs ${message.type === "error" ? "text-red-400" : "text-teal-400"}`}>
              {message.text}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <MagnifyingGlass size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索条目..."
              className="w-48 rounded-lg border border-white/10 bg-black/20 py-1.5 pl-8 pr-3 text-xs text-gray-300 outline-none placeholder:text-gray-600 focus:border-teal-500/50"
            />
          </div>
          <button
            onClick={() => setShowEditor(true)}
            className="flex items-center gap-1.5 rounded-lg bg-teal-500/20 px-3 py-1.5 text-xs text-teal-400 transition-colors hover:bg-teal-500/30"
          >
            <Plus size={13} /> 新建条目
          </button>
        </div>
      </header>

      <div className="flex" style={{ height: "calc(100vh - 53px)" }}>
        {/* Category sidebar */}
        <aside className="w-56 shrink-0 overflow-y-auto border-r border-white/[0.04] p-3">
          <CategorySidebar categories={categories} selected={selectedCategory} onSelect={handleCategorySelect} />
        </aside>

        {/* Entry list */}
        <div className="flex w-80 shrink-0 flex-col border-r border-white/[0.04]">
          {/* Batch toolbar */}
          {selectedSlugs.size > 0 && (
            <div className="flex items-center gap-1.5 border-b border-white/[0.04] px-3 py-2">
              <span className="mr-1 text-[10px] text-gray-500">已选 {selectedSlugs.size} 项</span>
              <button onClick={() => handleBatchAction("published")}
                className="rounded bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-400 transition hover:bg-emerald-500/25">
                发布
              </button>
              <button onClick={() => handleBatchAction("retired")}
                className="rounded bg-gray-500/15 px-2 py-1 text-[10px] text-gray-400 transition hover:bg-gray-500/25">
                停用
              </button>
              <button onClick={() => handleBatchAction("delete")}
                className="rounded bg-red-500/15 px-2 py-1 text-[10px] text-red-400 transition hover:bg-red-500/25">
                删除
              </button>
              <button onClick={() => setSelectedSlugs(new Set())}
                className="ml-auto rounded px-2 py-1 text-[10px] text-gray-600 transition hover:text-gray-400">
                取消
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto">
            <EntryList entries={entries} selectedSlug={selectedEntry} selectedSlugs={selectedSlugs} onSelect={handleSelectEntry} onToggleSelect={handleToggleSelect} />
          </div>
        </div>

        {/* Detail pane */}
        <main className="flex-1 overflow-y-auto p-6">
          {entryDetail ? (
            <EntryDetailView
              key={entryDetail.slug}
              entry={entryDetail}
              onEdit={() => setShowEditor(true)}
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              onBack={() => setSelectedEntry(null)}
              onEntryUpdated={() => loadEntryDetail(entryDetail.slug)}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-32 text-gray-600">
              <BookOpenText size={48} className="mb-3 opacity-20" />
              <p className="text-sm">选择一个条目查看详情</p>
            </div>
          )}
        </main>
      </div>

      {showEditor && (
        <EntryEditor
          entry={entryDetail}
          categories={categories}
          selectedCategory={selectedCategory}
          onSave={handleSave}
          onCancel={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}
