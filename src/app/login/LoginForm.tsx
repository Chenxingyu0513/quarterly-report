"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/";

  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();

      if (data.success) {
        const safeFrom = from.startsWith("/") && !from.startsWith("//") ? from : "/";
        router.push(safeFrom);
      } else {
        setError(data.error || "登录失败");
      }
    } catch {
      setError("请求失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#111214]">
      <div className="w-full max-w-sm px-6">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-white">个人工作平台登录</h1>
          <p className="mt-2 text-sm text-white/40">
            输入管理员口令以访问内部工作区
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="输入口令"
              autoFocus
              className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition focus:border-white/30 focus:bg-white/[0.07]"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="w-full rounded-lg bg-white/10 py-3 text-sm font-bold text-white transition hover:bg-white/15 disabled:opacity-40"
          >
            {loading ? "验证中..." : "进入工作平台"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/reports"
            className="text-xs text-white/30 transition hover:text-white/50"
          >
            访问公开归档 →
          </Link>
        </div>
      </div>
    </div>
  );
}
