import sharp from "sharp";
import path from "path";
import fs from "fs";

/**
 * 图片优化配置
 * - 最长边限制 1200px（PDF 内卡片展示宽约 500-700px，1200px 留有充足余量）
 * - JPEG 质量 70（视觉与 80 无显著差异，体积减半）
 * - PNG 透明图拍平白底转 JPEG
 * - 自动纠正 EXIF 方向
 */
export interface OptimizeOptions {
  maxDimension?: number;
  jpegQuality?: number;
  webpQuality?: number;
}

const DEFAULT_OPTIONS: OptimizeOptions = {
  maxDimension: 1200,
  jpegQuality: 70,
  webpQuality: 70,
};

const JPEG_EXTENSIONS = new Set([".jpg", ".jpeg"]);
const WEBP_EXTENSIONS = new Set([".webp"]);
const PNG_EXTENSIONS = new Set([".png"]);

/**
 * 读取原始图片 buffer，返回优化后的 buffer。
 * 所有图片统一转为 JPEG（PDF 兼容性最好，体积最可控）。
 * PNG 透明通道用白底拍平。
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
    // 自动纠正 EXIF 方向
    image.rotate();

    const metadata = await image.metadata();

    if (!metadata.width || !metadata.height) {
      return inputBuffer;
    }

    const maxDim = opts.maxDimension!;
    const needsResize = metadata.width > maxDim || metadata.height > maxDim;

    // 无损且尺寸已达标，直接返回
    if (!needsResize && !JPEG_EXTENSIONS.has(ext) && !WEBP_EXTENSIONS.has(ext) && !PNG_EXTENSIONS.has(ext)) {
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

    // PNG: 拍平透明通道为白底，统一输出 JPEG
    if (PNG_EXTENSIONS.has(ext)) {
      return image
        .flatten({ background: { r: 255, g: 255, b: 255 } })
        .jpeg({ quality: opts.jpegQuality })
        .toBuffer();
    }

    if (JPEG_EXTENSIONS.has(ext)) {
      return image.jpeg({ quality: opts.jpegQuality }).toBuffer();
    }

    if (WEBP_EXTENSIONS.has(ext)) {
      return image.webp({ quality: opts.webpQuality }).toBuffer();
    }

    // 其他格式：转 JPEG
    return image.jpeg({ quality: opts.jpegQuality }).toBuffer();
  } catch {
    // 优化失败时返回原始 buffer，不阻断发布
    return inputBuffer;
  }
}

/**
 * PDF 体积超标时降质重试：用更激进的参数重新优化目录内所有图片。
 * 返回优化后的图片数量和总大小（字节）。
 */
export async function reoptimizeImagesInDir(
  imagesDir: string,
  options: OptimizeOptions = {},
): Promise<{ count: number; totalBytes: number }> {
  if (!fs.existsSync(imagesDir)) return { count: 0, totalBytes: 0 };

  const files = fs.readdirSync(imagesDir).filter((f) => {
    const stat = fs.statSync(path.join(imagesDir, f));
    return stat.isFile() && stat.size > 0;
  });

  let totalBytes = 0;
  let count = 0;

  for (const file of files) {
    const filePath = path.join(imagesDir, file);
    const raw = fs.readFileSync(filePath);
    const optimized = await optimizeImage(raw, file, options);
    fs.writeFileSync(filePath, optimized);
    totalBytes += optimized.length;
    count++;
  }

  return { count, totalBytes };
}
