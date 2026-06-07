import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { getOfflineExportPath } from "@/lib/offline-export";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ fileName: string }> },
) {
  const { fileName } = await context.params;
  const filePath = getOfflineExportPath(fileName);
  if (!filePath) return NextResponse.json({ error: "文件不存在" }, { status: 404 });

  return new NextResponse(fs.readFileSync(filePath), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(decodeURIComponent(fileName))}`,
      "Content-Length": String(fs.statSync(filePath).size),
      "Cache-Control": "no-store",
    },
  });
}
