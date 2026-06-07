import { NextResponse } from "next/server";
import { exec } from "child_process";

export async function POST(): Promise<NextResponse> {
  try {
    return await new Promise<NextResponse>((resolve) => {
      exec(
        "node scripts/check-images.mjs",
        {
          cwd: /* turbopackIgnore: true */ process.cwd(),
          env: { ...process.env, AUTO_START_DEV: "1" },
        },
        (error, stdout, stderr) => {
          // Parse results from stdout
          const totalMatch = stdout.match(/案例页图片：(\d+)\/(\d+)/);
          const okCount = totalMatch ? parseInt(totalMatch[1]) : 0;
          const totalCount = totalMatch ? parseInt(totalMatch[2]) : 0;

          if (error) {
            resolve(
              NextResponse.json({
                success: false,
                totalImages: totalCount,
                okImages: okCount,
                brokenImages: totalCount - okCount,
                output: stdout,
                error: stderr || "图片检查失败",
              })
            );
          } else {
            resolve(
              NextResponse.json({
                success: true,
                totalImages: totalCount,
                okImages: okCount,
                brokenImages: totalCount - okCount,
                output: stdout,
              })
            );
          }
        }
      );
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
