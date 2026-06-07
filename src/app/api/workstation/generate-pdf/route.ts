import { NextResponse } from "next/server";
import { exec } from "child_process";

const PDF_OUTPUT = "artifacts/latest/客服区抄收质量工作汇总.pdf";

export async function POST(): Promise<NextResponse> {
  try {
    return await new Promise<NextResponse>((resolve) => {
      exec(
        "node scripts/generate-pdf.mjs",
        {
          cwd: /* turbopackIgnore: true */ process.cwd(),
          env: { ...process.env, AUTO_START_DEV: "1" },
        },
        (error, stdout, stderr) => {
          if (error) {
            resolve(
              NextResponse.json({
                success: false,
                filePath: PDF_OUTPUT,
                output: stdout,
                error: stderr || "PDF 生成失败",
              }),
            );
          } else {
            resolve(
              NextResponse.json({
                success: true,
                filePath: PDF_OUTPUT,
                output: stdout,
              }),
            );
          }
        },
      );
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
