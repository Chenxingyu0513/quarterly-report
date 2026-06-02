# InsightGrid 自适应高度 + 智能分页设计

> 第 5/6 章长文字承载方案，解决 line-clamp 截断问题

---

## 一、背景与目标

### 问题

当前 `InsightGrid` 组件使用 `line-clamp` 截断描述文本：
- 2 条 → 8 行 clamp
- 3 条 → 5 行 clamp
- 4+ 条 → 4 行 clamp

AI 生成的描述文本经常超过 clamp 限制，导致汇报内容不完整。

### 目标

1. 移除常规 line-clamp 截断，正常正文完整显示
2. 卡片高度根据内容自适应
3. 根据条目数量和文本长度智能分页
4. 打印/PDF 模式使用同一套分页逻辑

---

## 二、布局规则

### 1 条

- 单卡大版式
- 居中，最大宽度 48rem
- 完整展示

### 2 条

- 双卡 2 列布局
- 内容完整展示
- 如果单条特别长（估算高度 > 400px），自动拆成上下两页

### 3 条

根据文本长度分三档（通过 `getInsightLayout(items)` 统一判断）：

| 档位 | 判断条件 | 布局 |
|------|----------|------|
| 短文本 | 每条 `estimateInsightHeight() ≤ 160px` | 3 列等宽 |
| 中长文本 | 任意一条 > 160px | 2 + 1（下方铺满） |
| 长文本 | 任意一条 > 320px，或总高度 > 页面容量 | 自动分页 |

**2+1 布局细节：**
- 上方两张等宽并排（`grid-template-columns: 1fr 1fr`）
- 下方一张 `grid-column: 1 / -1` 横向铺满
- 下方卡片与上方卡片保持相同 padding 和样式
- 视觉上形成稳定的"倒品字"结构

### 4 条

- 默认 2x2 网格
- 如果总估算高度 > 页面容量，自动拆成 2 + 2 分页

### 5 条及以上

- 默认分页
- 每页 2~4 条，根据文本长度自动决定
- 分页优先于截断

---

## 三、高度估算公式

### `estimateInsightHeight(item)`

```
cardPadding = 48px  (上下各 24px)
titleArea = title.length > 20 ? 76px : 38px  (标题超长换行)
titleDescGap = 10px
descCharsPerLine = 32  (中文每行约 30~35 字，取保守值)
descLines = ceil(item.desc.length / descCharsPerLine)
descHeight = descLines × 27px  (1rem × 1.7 行高)

total = cardPadding + titleArea + titleDescGap + descHeight
```

### 页面可用高度

```
PAGE_TOTAL_HEIGHT = 560px  (保守值)
PAGINATION_OVERHEAD = 40px  (分页指示器 + 底部安全间距)
PAGE_USABLE_HEIGHT = PAGE_TOTAL_HEIGHT - PAGINATION_OVERHEAD = 520px
```

实际分页阈值按 520px 处理，不塞满 560px。

---

## 四、分页算法（布局感知）

### 核心原则

分页算法必须"布局感知"：`estimatePageHeight()` 按布局计算页面高度，而非简单累加所有卡片高度。

**原因：** 2 列一行的高度是 `max(左卡, 右卡)`，不是两卡相加。简单累加会导致过度分页。

### `estimatePageHeight(items, layout)`

```
function estimatePageHeight(items, layout):
  heights = items.map(estimateInsightHeight)
  gap = 16px  (卡片间距)

  switch layout:
    case "single":
      return heights[0]

    case "two-col":
      // 2 列：一行，取 max
      return Math.max(heights[0], heights[1])

    case "three-col":
      // 3 列短文本：一行，取 max
      return Math.max(...heights)

    case "two-plus-one":
      // 2+1：上方 max(两卡) + gap + 下方第三卡
      return Math.max(heights[0], heights[1]) + gap + heights[2]

    case "two-by-two":
      // 2x2：第一行 max + gap + 第二行 max
      row1 = Math.max(heights[0], heights[1])
      row2 = heights.length > 2 ? Math.max(heights[2], heights[3] ?? 0) : 0
      return row1 + gap + row2

    default:
      // 降级：累加
      return heights.reduce((a, b) => a + b, 0) + gap * (heights.length - 1)
```

### `paginateInsights(items)`

```
function paginateInsights(items):
  if items.length <= 0: return []

  pages = []
  remaining = [...items]

  while remaining.length > 0:
    // 尝试放入 1~4 条，找最大能放下的组合
    bestCount = 1
    bestLayout = getInsightLayout(remaining.slice(0, 1))

    for count = min(4, remaining.length); count >= 1; count--:
      candidate = remaining.slice(0, count)
      layout = getInsightLayout(candidate)
      pageH = estimatePageHeight(candidate, layout)

      if pageH <= PAGE_USABLE_HEIGHT:
        bestCount = count
        bestLayout = layout
        break  // 找到最大可放入数量

    pageItems = remaining.slice(0, bestCount)
    pages.push({ items: pageItems, layout: bestLayout })
    remaining = remaining.slice(bestCount)

  return pages
```

### `getInsightLayout(items)`

统一服务分页和渲染，不只看 count，也看 estimated heights：

```
function getInsightLayout(items):
  count = items.length
  heights = items.map(estimateInsightHeight)
  maxH = Math.max(...heights)

  if count <= 1: return "single"
  if count === 2: return "two-col"
  if count === 3:
    if maxH <= 160: return "three-col"      // 短文本：3 列
    if maxH <= 320: return "two-plus-one"   // 中长文本：2+1
    return "two-col"                         // 长文本：降级为 2 列，由分页器拆页
  return "two-col"  // 4+ 条默认 2 列
```

**关键：** `getInsightLayout()` 同时被 `paginateInsights()` 和渲染逻辑调用，确保分页阶段预估的布局与实际渲染一致。

---

## 五、CSS 策略

### 描述文本：移除默认 line-clamp

**当前 CSS：**
```css
.insight-card .insight-desc {
  -webkit-line-clamp: 3;  /* 必须移除 */
}
```

**修改为：**
```css
.insight-card .insight-desc {
  font-size: 1rem;
  line-height: 1.7;
  color: var(--text-secondary);
  margin-top: 0.6rem;
  /* 默认不 clamp，完整显示 */
}
```

- `descClamp` prop 仅在显式传入时启用 clamp
- 默认正文必须完整显示

### 标题文本：保留 2 行 clamp 作为设计选择

**决策：** 标题保留 2 行 clamp，原因：
- 标题应保持简短精炼（AI 生成时已在 prompt 中要求简短）
- 2 行标题在卡片中视觉效果好
- 超过 2 行的标题通常意味着需要精简

**CSS 保持不变：**
```css
.insight-card .insight-title {
  -webkit-line-clamp: 2;  /* 保留 */
}
```

**高度估算中已计入标题 2 行 clamp：** `titleArea` 最大按 76px（2 行）计算。

### 新增 3 条布局样式

```css
/* 3 条短文本：3 列等宽 */
.insight-grid-3-col {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

/* 3 条中长文本：2+1，下方铺满 */
.insight-grid-2-plus-1 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}
.insight-grid-2-plus-1 > :last-child {
  grid-column: 1 / -1;
}
```

---

## 六、交互分页状态

### page state 越界处理

当 items 变化导致 pages 数量减少时，当前 page 可能越界。

```
// 在 paginateInsights 结果变化后：
useEffect(() => {
  setPage((p) => {
    const totalPages = pages.length
    if (totalPages === 0) return 0
    return Math.min(p, totalPages - 1)
  })
}, [pages.length])
```

- items 变化后，如果当前 page >= totalPages，自动回退到最后一页
- 不会出现当前页为空的情况

---

## 七、打印/PDF 模式

### 核心要求

- `printMode` 和 interactive 模式共用同一套 `paginateInsights()` 分页结果
- `printMode` 只是不显示交互按钮（翻页、页码指示器）

### printMode 渲染细节

```
if printMode:
  for each page in pages:
    <div style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
      <PageGrid items={page.items} layout={page.layout} />
    </div>
```

### 打印/PDF 额外要求

1. **break-inside 双重设置：** 同时设置 `break-inside: avoid` 和 `page-break-inside: avoid`（兼容不同浏览器）
2. **禁用 reveal 动画：** printMode 下禁用 `.reveal` 动画，避免动画影响截图/PDF
3. **不显示交互按钮：** 打印/PDF 中不显示翻页按钮和页码指示器
4. **PDF 验证范围：** 不能只看第一页，必须检查包含第 5/6 章分页后的所有页面

---

## 八、需要修改的文件

| 文件 | 修改内容 |
|------|----------|
| `src/components/InsightGrid.tsx` | 核心改造：移除 line-clamp 依赖，新增 `estimateInsightHeight()`、`estimatePageHeight()`、`paginateInsights()`、`getInsightLayout()`，布局感知分页，page 越界处理 |
| `src/app/globals.css` | 移除 `.insight-desc` 的默认 `line-clamp: 3`，新增 `.insight-grid-3-col`、`.insight-grid-2-plus-1` 样式，printMode 禁用 reveal 动画 |
| `src/components/slides/RootCauseSlide.tsx` | 无需修改，已统一使用 InsightGrid |
| `src/components/slides/ImprovementSlide.tsx` | 无需修改，已统一使用 InsightGrid |

---

## 九、验收要求

### 测试场景

| 场景 | 条目数 | 文本长度 | 预期布局 |
|------|--------|----------|----------|
| A | 2 条 | 短文本（≤ 60 字） | 双卡 2 列，不分页 |
| B | 3 条 | 短文本（≤ 60 字） | 3 列等宽 |
| C | 3 条 | 中长文本（60~150 字） | 2+1 布局 |
| D | 3 条 | 长文本（> 150 字） | 自动分页 |
| E | 4 条 | 长文本 | 2x2 或分页 |
| F | 5~6 条 | 混合长短 | 自动分页，每页 2~4 条 |

### 验证范围

1. `/presentation` — 网页演示页
2. `/reports/[slug]` — 已发布页
3. `/reports/[slug]/print` — 打印页
4. PDF 导出（检查所有页面，不只是第一页）

### 验收结果需说明

1. 具体实现了哪些布局规则
2. 分页估算公式（含布局感知逻辑）
3. printMode 是否共用分页逻辑
4. 是否仍存在 line-clamp 截断（desc 默认不 clamp，title 保留 2 行 clamp）
5. lint/build 结果

---

## 十、与现有系统的关系

### RootCauseSlide / ImprovementSlide

这两个组件已统一使用 `<InsightGrid items={...} />`，无需单独修改。InsightGrid 的改造会自动生效。

### printMode

现有 `printMode` 通过 `useReportData().printMode` 传入。改造后 `printMode` 共用同一套分页逻辑，只是渲染方式不同（不显示交互按钮，每块加 `break-inside: avoid`，禁用 reveal 动画）。

### 现有 descClamp prop

保留 `descClamp` prop 作为可选覆盖，但默认值改为不 clamp（`undefined` 表示不截断）。仅在调用方显式传入时才启用 clamp。
