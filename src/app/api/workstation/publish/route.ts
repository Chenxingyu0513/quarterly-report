import { NextResponse } from "next/server";
import { publishReport } from "@/lib/workstation";

export async function POST(): Promise<NextResponse> {
  try {
    const result = await publishReport();
    if (!result.success) {
      return NextResponse.json(result, {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    // Return a clean response without the filesystem path (avoids encoding issues with Chinese paths)
    const response = Object.fromEntries(
      Object.entries(result).filter(([k]) => k !== "path"),
    );
    return NextResponse.json(response, {
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
