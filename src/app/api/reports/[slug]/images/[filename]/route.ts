import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
};

function extToMime(ext: string): string {
  return MIME_MAP[ext.toLowerCase()] || "application/octet-stream";
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string; filename: string }> },
) {
  const { slug, filename } = await params;

  // Security: strict validation
  if (!/^[a-zA-Z0-9-]+$/.test(slug)) {
    return new NextResponse("Invalid slug", { status: 400 });
  }
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z]+$/.test(filename)) {
    return new NextResponse("Invalid filename", { status: 400 });
  }

  const publishedDir = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports");
  const finalPath = path.join(publishedDir, slug, "images", filename);
  const tmpPath = path.join(publishedDir, `.tmp-${slug}`, "images", filename);
  const useSnapshot = request.nextUrl.searchParams.get("snapshot") === "1";
  const filePath = useSnapshot
    ? fs.existsSync(tmpPath) ? tmpPath : fs.existsSync(finalPath) ? finalPath : null
    : fs.existsSync(finalPath) ? finalPath : fs.existsSync(tmpPath) ? tmpPath : null;

  if (!filePath) {
    return new NextResponse("Not found", { status: 404 });
  }

  const ext = path.extname(filename).toLowerCase();
  const mime = extToMime(ext);
  const content = fs.readFileSync(filePath);

  return new NextResponse(content, {
    headers: {
      "Content-Type": mime,
      "Cache-Control": useSnapshot
        ? "no-store, max-age=0"
        : "public, max-age=31536000, immutable",
    },
  });
}
