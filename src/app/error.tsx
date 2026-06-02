"use client";

import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#111214] text-white">
      <div className="text-center">
        <p className="text-6xl font-bold text-white/10">500</p>
        <h1 className="mt-4 text-xl font-bold">服务异常</h1>
        <p className="mt-2 max-w-md text-sm text-white/40">
          {error.message || "服务器遇到了意外错误，请稍后重试。"}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-white/70 transition hover:bg-white/15"
          >
            重试
          </button>
          <Link
            href="/reports"
            className="rounded-lg bg-white/5 px-4 py-2 text-sm font-bold text-white/50 transition hover:bg-white/10"
          >
            归档首页
          </Link>
        </div>
      </div>
    </div>
  );
}
