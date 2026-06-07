"use client";

import type { InsightItem } from "./insight-types";
import EditableCard from "./EditableCard";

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

export default InsightSection;
