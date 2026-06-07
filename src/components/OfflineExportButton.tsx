"use client";

import { useState } from "react";

export default function OfflineExportButton({ slug }: { slug: string }) {
  const [status, setStatus] = useState<"idle" | "running" | "error">("idle");
  const [message, setMessage] = useState("");

  const exportPackage = async () => {
    const confirmed = window.confirm(
      "离线演示包将包含真实客户信息和现场照片。请确认仅用于受控内部电脑和存储设备。",
    );
    if (!confirmed) return;

    setStatus("running");
    setMessage("");
    try {
      const response = await fetch("/api/offline-export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "生成失败");
      window.location.href = data.downloadUrl;
      setStatus("idle");
      setMessage(`已生成 ${data.fileName}`);
    } catch (error: unknown) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "生成失败");
    }
  };

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={exportPackage}
        disabled={status === "running"}
        className="rounded-lg border border-sky-400/25 bg-sky-400/10 px-4 py-2 text-sm font-bold text-sky-300 transition hover:bg-sky-400/15 disabled:opacity-50"
      >
        {status === "running" ? "正在生成离线包..." : "导出离线演示包"}
      </button>
      {message && <span className={`max-w-56 text-xs ${status === "error" ? "text-danger" : "text-emerald-400"}`}>{message}</span>}
    </div>
  );
}
