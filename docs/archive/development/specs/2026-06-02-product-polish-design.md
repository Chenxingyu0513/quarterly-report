# 产品打磨和统一性修复 — 设计规格

> 日期：2026-06-02
> 范围：项目清理、工作台产品化、演示稿统一化、归档页收口

---

## Phase 1：项目层清理

### 1.1 删除临时文件

- 删除 `.next-dev.log`（临时运行产物）
- 在 `.gitignore` 中加入 `.next-dev.log`

### 1.2 移动并修正 HANDOVER.md

- 移动 `HANDOVER.md` → `docs/archive/HANDOVER.md`
- 修正过时内容：
  - `docs/superpowers/` → `docs/`（superpowers 是开发期工具目录）
  - `WORKSTATION_TOKEN` → `WORKSTATION_PASSWORD`

### 1.3 保留不动的文件

- `DEPLOY.md` — 部署文档，有参考价值
- `DESIGN_SPEC.md` — 设计规格，有参考价值
- `.bat` 脚本 — 用户便利工具
- `docs/superpowers/` — 开发期设计文档，有归档价值

### 1.4 docs 一致性检查

- 检查 `docs/` 下所有文件是否引用了已不存在的路径
- 修正所有过时引用

### 涉及文件

| 文件 | 操作 |
|------|------|
| `.next-dev.log` | 删除 |
| `.gitignore` | 新增 `.next-dev.log` |
| `HANDOVER.md` | 移动到 `docs/archive/HANDOVER.md` 并修正 |

---

## Phase 2：工作台产品化

### 2.1 StatusBadge 尺寸放大

当前：`px-2.5 py-0.5 text-[0.72rem]`
改为：`px-3 py-1 text-[0.78rem]`

### 2.2 状态视觉增强

- 成功状态：增加左侧绿色竖条 `border-l-2 border-emerald-500`
- 运行中状态：保持 `animate-pulse`，增加底色强度
- 失败状态：增加红色背景从 `bg-danger/15` 到 `bg-danger/20`

### 2.3 结果摘要强化

- padding 从 `py-2.5` 增加到 `py-3`
- 字号从 `text-[0.82rem]` 增加到 `text-[0.85rem]`
- 成功底色从 `emerald-500/12` 提升到 `emerald-500/15`

### 2.4 视觉分区强化

- 流程区：`bg-bg-panel/30` → `bg-bg-panel/40`
- 工具区：`bg-bg-panel/20` → `bg-bg-panel/30`
- 区块间距保持 `mb-10`

### 2.5 文字层级收口

| 元素 | 当前 | 改为 |
|------|------|------|
| 步骤标题 | `text-[1.05rem] font-bold` | `text-[1.1rem] font-bold` |
| 步骤描述 | `text-[0.85rem] text-text-secondary` | 保持不变 |
| 状态标签 | 已放大（见 2.1） | — |
| 结果摘要 | 已强化（见 2.3） | — |

### 涉及文件

| 文件 | 修改内容 |
|------|----------|
| `src/app/page.tsx` | StatusBadge、结果摘要、视觉分区、文字层级 |

---

## Phase 3：第5/6章截断修复

### 3.1 InsightGrid 动态 descClamp

在 InsightGrid 组件内部增加 `getDefaultClamp` 函数：

```tsx
function getDefaultClamp(count: number): number {
  if (count <= 2) return 8;  // 1-2条：几乎不截断（约200字）
  if (count === 3) return 5; // 3条：允许5行（约125字）
  return 4;                  // 4条+：允许4行（约100字）
}
```

### 3.2 使用方式

- InsightGrid 内部根据 `items.length` 自动计算默认 descClamp
- 外部传入的 `descClamp` prop 仍可覆盖（向后兼容）
- `DESC_CLAMP` map 已包含 1-6 的映射，无需修改

### 3.3 卡片布局不变

- 网格列数不变（1条=单列居中，2条=双列，3条=三列，4条+=双列）
- 卡片高度由内容自然撑开
- 分页逻辑不变（MAX_PER_PAGE=4）

### 3.4 预期效果

| 条目数 | descClamp | 可展示字数 | 截断程度 |
|--------|-----------|-----------|----------|
| 1-2条 | 8 | ~200字 | 几乎不截断 |
| 3条 | 5 | ~125字 | 轻微截断 |
| 4条+ | 4 | ~100字 | 适度截断 |

### 涉及文件

| 文件 | 修改内容 |
|------|----------|
| `src/components/InsightGrid.tsx` | 新增 `getDefaultClamp` 函数，修改默认 descClamp 逻辑 |

---

## Phase 4：归档页收口

### 4.1 文字层级统一

- 检查 `/reports` 归档首页的标题、副标题、卡片文字层级
- 检查 `/reports/[slug]` 已发布页的标题、导航、内容文字层级
- 确保与工作台的文字层级一致（标题 bold、描述 secondary、辅助 muted）
- 如果页面使用了硬编码的 Tailwind 字号类，替换为语义类或统一值

### 4.2 只读感保持

- 确保已发布页无编辑入口
- PDF/打印按钮风格与正式气质一致

### 涉及文件

| 文件 | 修改内容 |
|------|----------|
| `src/app/reports/page.tsx` | 文字层级检查 |
| `src/app/reports/[period]/page.tsx` | 文字层级检查 |

---

## Phase 5：专项自审查

### 5.1 根目录自审查

- 无过时文档
- 无旧目录引用
- 无临时产物残留

### 5.2 工作台自审查

- 5步状态清晰
- 颜色层级拉开
- 无明显工程工具感

### 5.3 演示稿自审查

- 第5/6章长文字不截断
- 字号统一落地

### 5.4 字号自审查

- 无散落的 Tailwind 临时字号（装饰性数字除外）

### 5.5 验证命令

- `npm run lint` — 0 errors
- `npm run build` — 全部页面生成成功

---

## 执行顺序

```
Phase 1 (清理) → Phase 3 (截断修复) → Phase 2 (工作台) → Phase 4 (归档页) → Phase 5 (自审查)
```

Phase 1 先行清理项目层。Phase 3 优先修复第5/6章截断问题（用户明确要求）。Phase 2 工作台产品化。Phase 4 归档页收口。Phase 5 最终自审查。
