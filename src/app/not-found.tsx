import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#111214] text-white">
      <div className="text-center">
        <p className="text-6xl font-bold text-white/10">404</p>
        <h1 className="mt-4 text-xl font-bold">页面未找到</h1>
        <p className="mt-2 text-sm text-white/40">
          你访问的页面不存在或已被移除。
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/reports"
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-white/70 transition hover:bg-white/15"
          >
            归档首页
          </Link>
          <Link
            href="/"
            className="rounded-lg bg-white/5 px-4 py-2 text-sm font-bold text-white/50 transition hover:bg-white/10"
          >
            工作台
          </Link>
        </div>
      </div>
    </div>
  );
}
