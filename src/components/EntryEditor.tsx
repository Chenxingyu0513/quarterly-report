"use client";

import { useState } from "react";
import type { Category, EntryDetail } from "./knowledge-types";

// ── Entry Editor Modal ────────────────────────────────────────

export default function EntryEditor({
  entry, categories, selectedCategory, onSave, onCancel,
}: {
  entry: EntryDetail | null;
  categories: Category[];
  selectedCategory: string | null;
  onSave: (data: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(entry?.name || "");
  const [content, setContent] = useState(entry?.content || "");
  const [slug, setSlug] = useState(entry?.slug || "");
  const [aliases, setAliases] = useState(entry?.aliases.join(", ") || "");
  const [riskLevel, setRiskLevel] = useState(entry?.riskLevel || "");
  const [categorySlug, setCategorySlug] = useState(entry?.categorySlug || selectedCategory || categories[0]?.slug || "");
  const [saving, setSaving] = useState(false);
  const isNew = !entry;

  const handleSave = async () => {
    if (!name.trim() || !content.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        content: content.trim(),
        slug: slug.trim(),
        aliases: aliases.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
        riskLevel: riskLevel || undefined,
        categorySlug,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div
        className="w-full max-w-2xl overflow-y-auto rounded-xl border border-white/[0.08] bg-[#15171c] p-6 shadow-2xl"
        style={{ maxHeight: "85vh" }}
      >
        <h2 className="mb-5 text-lg font-semibold text-gray-100">
          {isNew ? "新建知识条目" : "编辑条目"}
        </h2>

        <div className="flex flex-col gap-4">
          {isNew && (
            <>
              <div>
                <label className="mb-1 block text-xs text-gray-500">Slug（唯一标识）</label>
                <input value={slug} onChange={(e) => setSlug(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-gray-200 outline-none focus:border-teal-500/50"
                  placeholder="例如: glossary-翻拍" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-500">分类</label>
                <select value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-gray-200 outline-none focus:border-teal-500/50">
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs text-gray-500">名称</label>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-gray-200 outline-none focus:border-teal-500/50"
              placeholder="条目名称" />
          </div>

          <div>
            <label className="mb-1 block text-xs text-gray-500">别名（逗号分隔）</label>
            <input value={aliases} onChange={(e) => setAliases(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-gray-200 outline-none focus:border-teal-500/50"
              placeholder="别名1, 别名2" />
          </div>

          <div>
            <label className="mb-1 block text-xs text-gray-500">风险等级</label>
            <select value={riskLevel} onChange={(e) => setRiskLevel(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-gray-200 outline-none focus:border-teal-500/50">
              <option value="">无</option>
              <option value="low">低</option>
              <option value="medium">中</option>
              <option value="high">高</option>
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs text-gray-500">内容</label>
              <button
                type="button"
                onClick={async () => {
                  if (!content.trim()) return;
                  try {
                    const r = await fetch("/api/knowledge/polish", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ text: content }),
                    });
                    const data = await r.json();
                    if (!r.ok) throw new Error(data.error || "润色失败");
                    setContent(data.polished);
                  } catch (err) {
                    alert(err instanceof Error ? err.message : "润色失败");
                  }
                }}
                disabled={!content.trim()}
                className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] text-gray-500 transition hover:border-teal-500/30 hover:text-teal-400 disabled:opacity-30"
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                AI 润色
              </button>
            </div>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={10}
              className="w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2 font-mono text-sm text-gray-200 outline-none focus:border-teal-500/50"
              placeholder="条目详细内容" />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-400 transition-colors hover:bg-white/[0.04] hover:text-gray-200">
            取消
          </button>
          <button onClick={handleSave} disabled={saving || !name.trim() || !content.trim()}
            className="rounded-lg bg-teal-500/20 px-4 py-2 text-sm text-teal-400 transition-colors hover:bg-teal-500/30 disabled:opacity-50">
            {saving ? "保存中..." : "保存"}
          </button>
        </div>
      </div>
    </div>
  );
}
