# PDF 与图片体积优化设计

日期：2026-06-07

## 问题

发布归档 `2026-q1/images/` 72 张图片共 89.9 MB，`report.pdf` 134.5 MB，远超稳定版上限 50 MB（目标 30 MB）。

根因：`optimizeImage()` 默认参数 `maxDimension: 1600px, jpegQuality: 80` 对现场复核照片压缩不足，单张最大 7.24 MB。PNG 透明图未转 JPEG。

## 方案

### 1. 收紧 optimizeImage 默认参数

| 参数 | 旧值 | 新值 |
|------|------|------|
| maxDimension | 1600 | 1200 |
| jpegQuality | 80 | 70 |
| webpQuality | 80 | 70 |

附加改动：
- **PNG → JPEG**：白底拍平透明通道，统一输出 JPEG（PDF 兼容性最好）
- **EXIF 方向**：`sharp.rotate()` 自动纠正
- **其他格式**：统一转 JPEG

### 2. PDF 体积门禁

在 `generatePdfFromSnapshot()` 生成 PDF 后：

- ≤ 30 MB → 静默通过
- 30-50 MB → 警告，但通过
- \> 50 MB → 自动降质重试（1000px / quality 60），仍超标则失败

### 3. release:check 增加 PDF 上限

归档完整性检查新增：PDF > 50 MB 标记失败，> 30 MB 输出警告。

## 改动文件

| 文件 | 改动 |
|------|------|
| `src/lib/image-optimize.ts` | 默认参数 1200/70/70；PNG→JPEG；EXIF 方向；新增 reoptimizeImagesInDir |
| `src/lib/workstation-publish.ts` | generatePdfFromSnapshot 增加三档体积门禁 |
| `scripts/release-check.mjs` | 归档检查增加 PDF 体积阈值 |
| `src/__tests__/image-optimize.test.ts` | 适配 PNG→JPEG 新行为 |

## 验证

- `npm run lint` — 零错误零警告
- `npm run test` — 67/67 通过
- `npm run build` — 39 页面，零警告
- 图片压缩效果待下次发布实际验证
