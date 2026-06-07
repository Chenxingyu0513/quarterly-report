import sharp from "sharp";
import path from "path";

/**
 * 图片优化配置
 * - 最长边限制 1600px（A4 横版 300dpi 约 3508px，但 PDF 内卡片展示无需此精度）
 * - JPEG/WebP 质量 80
 * - PNG 仅缩放不压缩（保持透明通道）
 */
export interface OptimizeOptions {
  maxDimension?: number;
  jpegQuality?: number;
  webpQuality?: number;
}

const DEFAULT_OPTIONS: OptimizeOptions = {
  maxDimension: 1600,
  jpegQuality: 80,
  webpQuality: 80,
};

const JPEG_EXTENSIONS = new Set([".jpg", ".jpeg"]);
const WEBP_EXTENSIONS = new Set([".webp"]);

/**
 * 读取原始图片 buffer，返回优化后的 buffer。
 * 如果不需要优化（尺寸已小于阈值，或格式不支持），返回原始 buffer。
 * 优化失败时静默返回原始 buffer（不阻断发布流程）。
 */
export async function optimizeImage(
  inputBuffer: Buffer,
  filePath: string,
  options: OptimizeOptions = {},
): Promise<Buffer> {
  try {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    const ext = path.extname(filePath).toLowerCase();

    const image = sharp(inputBuffer);
    const metadata = await image.metadata();

    if (!metadata.width || !metadata.height) {
      return inputBuffer;
    }

    const maxDim = opts.maxDimension!;
    const needsResize = metadata.width > maxDim || metadata.height > maxDim;

    if (!needsResize && !JPEG_EXTENSIONS.has(ext) && !WEBP_EXTENSIONS.has(ext)) {
      return inputBuffer;
    }

    if (needsResize) {
      image.resize({
        width: metadata.width > metadata.height ? maxDim : undefined,
        height: metadata.height >= metadata.width ? maxDim : undefined,
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    if (JPEG_EXTENSIONS.has(ext)) {
      return image.jpeg({ quality: opts.jpegQuality }).toBuffer();
    }

    if (WEBP_EXTENSIONS.has(ext)) {
      return image.webp({ quality: opts.webpQuality }).toBuffer();
    }

    // PNG: resize only, no compression loss
    if (needsResize) {
      return image.png().toBuffer();
    }

    return inputBuffer;
  } catch {
    // 优化失败时返回原始 buffer，不阻断发布
    return inputBuffer;
  }
}
