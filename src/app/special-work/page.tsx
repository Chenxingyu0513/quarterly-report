"use client";

import { useEffect, useMemo, useState } from "react";
import WorkstationNav from "@/components/WorkstationNav";

interface FolderItem {
  registrationNumber: string;
  photoCount: number;
  modifiedAt: string;
}

interface SpecialData {
  configured: boolean;
  photoRoot: string;
  folderCount: number;
  photoCount: number;
  folders: FolderItem[];
  error?: string;
}

export default function SpecialWorkPage() {
  const [data, setData] = useState<SpecialData | null>(null);
  const [photoRoot, setPhotoRoot] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/special-work", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "读取失败");
        if (!cancelled) {
          setData(result);
          setPhotoRoot(result.photoRoot || "");
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "读取失败");
      });
    return () => { cancelled = true; };
  }, []);

  const folders = useMemo(
    () => (data?.folders || []).filter((folder) => folder.registrationNumber.toLowerCase().includes(query.trim().toLowerCase())),
    [data, query],
  );

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/special-work", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoRoot }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "保存失败");
      setData(result);
      setMessage("目录已保存并完成扫描");
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="workstation-shell">
      <WorkstationNav current="special" />
      <div className="workstation-content">
        <div className="text-xs font-semibold tracking-[0.2em] text-white/38">METERING COLLABORATION</div>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-white">防险表协同资料</h1>
        <p className="mt-2 max-w-2xl text-text-secondary">
          本页仅只读索引计量部门提供的防险表照片。安装、验收及设备技术责任属于计量部门；客服区和质控侧仅用于核对资料、记录发现并协同转办。平台不会移动、删除或上传照片。
        </p>

        <section className="mt-7 rounded-2xl border border-border-subtle bg-bg-panel p-5">
          <label className="text-sm font-bold text-text-primary" htmlFor="photo-root">照片根目录</label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              id="photo-root"
              value={photoRoot}
              onChange={(event) => setPhotoRoot(event.target.value)}
              placeholder="例如 D:\防险水表复核照片"
              className="min-w-0 flex-1 rounded-xl border border-border-strong bg-black/20 px-4 py-3 text-sm text-text-primary outline-none focus:border-accent"
            />
            <button onClick={save} disabled={saving} className="rounded-xl bg-accent px-5 py-3 font-bold text-bg-primary disabled:opacity-50" type="button">
              {saving ? "扫描中..." : "保存并扫描"}
            </button>
          </div>
          {message && <p className={`mt-3 text-sm ${message.includes("失败") || message.includes("不存在") ? "text-danger" : "text-emerald-400"}`}>{message}</p>}
          {data?.error && <p className="mt-3 text-sm text-danger">{data.error}</p>}
        </section>

        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          <Metric label="注册号文件夹" value={data?.folderCount ?? 0} />
          <Metric label="照片总数" value={data?.photoCount ?? 0} />
          <Metric label="目录状态" value={data?.configured && !data.error ? "正常" : "待配置"} />
        </section>

        <section className="mt-7 rounded-2xl border border-border-subtle bg-bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle p-4">
            <div>
              <h2 className="font-bold text-text-primary">注册号目录</h2>
              <p className="mt-1 text-xs text-text-muted">当前仅建立只读资料索引，不形成安装、验收或计量结论。</p>
            </div>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索注册号" className="rounded-lg border border-border-subtle bg-black/20 px-3 py-2 text-sm text-text-primary outline-none focus:border-accent" />
          </div>
          <div className="max-h-[55vh] overflow-auto ws-scrollbar">
            {folders.length === 0 ? (
              <div className="p-10 text-center text-sm text-text-muted">暂无可显示的注册号文件夹</div>
            ) : (
              <table className="case-table w-full text-sm">
                <thead><tr><th className="px-4 py-3 text-left">注册号</th><th className="px-4 py-3 text-right">照片</th><th className="px-4 py-3 text-right">最近修改</th></tr></thead>
                <tbody>
                  {folders.map((folder) => (
                    <tr key={folder.registrationNumber}>
                      <td className="px-4 py-3 font-mono font-bold text-text-primary">{folder.registrationNumber}</td>
                      <td className="px-4 py-3 text-right text-text-secondary">{folder.photoCount} 张</td>
                      <td className="px-4 py-3 text-right text-text-muted">{new Date(folder.modifiedAt).toLocaleString("zh-CN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-2xl border border-border-subtle bg-bg-panel p-5"><div className="text-sm font-bold text-text-muted">{label}</div><div className="mt-3 text-2xl font-bold text-text-primary">{value}</div></div>;
}
