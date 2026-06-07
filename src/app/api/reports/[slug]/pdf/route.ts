import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  // Security: strict validation
  if (!/^[a-zA-Z0-9-]+$/.test(slug)) {
    return new NextResponse("Invalid slug", { status: 400 });
  }

  const pdfPath = path.join(
    /* turbopackIgnore: true */ process.cwd(),
    "data",
    "published-reports",
    slug,
    "report.pdf",
  );

  if (!fs.existsSync(pdfPath)) {
    return new NextResponse("PDF not found", { status: 404 });
  }

  const content = fs.readFileSync(pdfPath);
  const filename = `${slug}-report.pdf`;

  return new NextResponse(content, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
