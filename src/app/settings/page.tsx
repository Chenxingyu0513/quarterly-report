"use client";

import { useEffect, useState } from "react";
import { CheckCircle, FloppyDisk, ShieldCheck, FileText } from "@phosphor-icons/react";
import WorkstationNav from "@/components/WorkstationNav";
import type { LocalSettings } from "@/lib/local-settings";

type Connections = Record<"feishu" | "deepseek" | "oracle" | "database", boolean>;

interface ConnectionTestResult {
  type: string;
  ok: boolean;
  message: string;
  testing: boolean;
}

const ENV_GUIDE = [
  {
    group: "飞书开放平台",
    vars: ["FEISHU_APP_ID", "FEISHU_APP_SECRET", "FEISHU_APP_TOKEN", "FEISHU_TABLE_ID"],
    doc: "在 https://open.feishu.cn 创建应用 → 获取 App ID 和 Secret → 从多维表格 URL 提取 app_token 和 table_id",
    link: "https://open.feishu.cn",
    key: "feishu",
  },
  {
    group: "AI 分析",
    vars: ["DEEPSEEK_API_KEY"],
    doc: "在 https://platform.deepseek.com 注册并创建 API Key",
    link: "https://platform.deepseek.com",
    key: "deepseek",
  },
  {
    group: "PostgreSQL 数据库",
    vars: ["DATABASE_URL"],
    doc: "格式：postgresql://user:password@host:port/database。本地开发默认 postgresql://postgres@localhost:5432/quarterly_report",
    key: "database",
  },
  {
    group: "Oracle 客户数据导出（可选）",
    vars: ["ORACLE_USER", "ORACLE_PASSWORD", "ORACLE_DSN"],
    doc: "仅公司内网可用，用于从 Oracle 导出客户基础信息",
    key: "oracle",
  },
  {
    group: "安全配置",
    vars: ["WORKSTATION_PASSWORD", "AUTH_SECRET"],
    doc: "WORKSTATION_PASSWORD 用于工作台登录；AUTH_SECRET 用于签发 cookie，生产环境必须设置",
    key: "",
  },
  {
    group: "公网发布（可选）",
    vars: ["PUBLISH_BASE_URL"],
    doc: "生产环境用于 Playwright 生成 PDF 的访问地址，如 https://report.example.com",
    key: "",
  },
];

export default function SettingsPage() {
  const [settings, setSettings] = useState<LocalSettings | null>(null);
  const [connections, setConnections] = useState<Connections | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, ConnectionTestResult>>({});
  const [envStatus, setEnvStatus] = useState<{ vars: { name: string; configured: boolean }[]; total: number; configured: number } | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<{ id: string; timestamp: string; action: string; details: string; result: string; errorMessage?: string; reportPeriod?: string }[] | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        setSettings(data.settings);
        setConnections(data.connections);
      })
      .catch(() => setMessage("设置读取失败"));
    fetch("/api/settings/env-status", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setEnvStatus(data))
      .catch(() => {});
  }, []);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "保存失败");
      setSettings(data.settings);
      setConnections(data.connections);
      setMessage("设置已安全保存");
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async (type: string) => {
    setTestResults((prev) => ({ ...prev, [type]: { type, ok: false, message: "测试中...", testing: true } }));
    try {
      const res = await fetch("/api/settings/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTestResults((prev) => ({ ...prev, [type]: { type, ok: false, message: data.error || "请求失败", testing: false } }));
      } else {
        setTestResults((prev) => ({ ...prev, [type]: { type, ok: data.ok, message: data.message, testing: false } }));
      }
    } catch {
      setTestResults((prev) => ({ ...prev, [type]: { type, ok: false, message: "请求失败", testing: false } }));
    }
  };

  const handleExport = () => {
    if (!settings) return;
    const blob = new Blob([JSON.stringify({ settings, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage("设置已导出");
  };

  const handleImport = async (file: File) => {
    setImporting(true);
    setMessage("");
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data.settings) throw new Error("文件格式无效：缺少 settings 字段");
      // Apply imported settings
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data.settings),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "导入失败");
      setSettings(result.settings);
      setConnections(result.connections);
      setMessage("设置已导入并应用");
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "导入失败");
    } finally {
      setImporting(false);
    }
  };

  return (
    <main className="workstation-shell workstation-scroll ws-scrollbar">
      <WorkstationNav current="settings" />
      <div className="workstation-content">
        <div className="workspace-eyebrow"><ShieldCheck size={14} /> LOCAL PREFERENCES</div>
        <h1 className="workspace-page-title">设置</h1>
        <p className="workspace-page-lead">仅管理安全的本机业务偏好。连接密钥仍由 .env 管理，页面不会读取或显示具体值。</p>

        {envStatus && !envStatus.configured && (
          <div className="mb-6 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm text-amber-300/90">
            检测到 {envStatus.total - envStatus.configured} 项环境变量未配置，请按下方指引完成配置后重启工作台。
          </div>
        )}

        {envStatus && (
          <details
            open={wizardOpen}
            onToggle={(e) => setWizardOpen((e.target as HTMLDetailsElement).open)}
            className="mb-6 rounded-xl border border-white/[0.06] bg-white/[0.02] overflow-hidden"
          >
            <summary className="flex cursor-pointer items-center gap-3 px-5 py-3.5 text-sm font-semibold text-gray-300 hover:bg-white/[0.02] select-none">
              <FileText size={16} className="text-teal-400" />
              <span>环境变量配置向导</span>
              <span className="ml-auto text-xs font-normal text-gray-500">
                {envStatus.configured}/{envStatus.total} 已配置
              </span>
            </summary>
            <div className="border-t border-white/[0.04] px-5 py-4 space-y-4">
              {ENV_GUIDE.map((group) => {
                const allConfigured = group.vars.every((v) => envStatus.vars.find((e) => e.name === v)?.configured);
                return (
                  <div key={group.group} className={`rounded-lg border ${allConfigured ? "border-emerald-500/15 bg-emerald-500/[0.02]" : "border-white/[0.06]"} p-3.5`}>
                    <div className="flex items-center gap-2.5 mb-2">
                      <CheckCircle size={15} weight={allConfigured ? "fill" : "regular"} className={allConfigured ? "text-emerald-400" : "text-gray-600"} />
                      <span className="text-sm font-medium text-gray-300">{group.group}</span>
                      {group.link && (
                        <a href={group.link} target="_blank" rel="noopener noreferrer" className="ml-auto text-[10px] text-gray-600 hover:text-gray-400 underline">打开官网</a>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed mb-2">{group.doc}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.vars.map((v) => {
                        const st = envStatus.vars.find((e) => e.name === v);
                        return (
                          <span key={v} className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono ${
                            st?.configured ? "bg-emerald-500/10 text-emerald-400" : "bg-gray-500/10 text-gray-500"
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${st?.configured ? "bg-emerald-500" : "bg-gray-600"}`} />
                            {v}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              <p className="text-xs text-gray-600 leading-relaxed pt-2">
                修改 .env 文件后需要重启工作台才能生效。设置页面不会读取或显示具体的密钥值。
              </p>
            </div>
          </details>
        )}

        {settings && (
          <div className="settings-grid">
            <section className="workspace-form-panel">
              <h2>业务与界面</h2>
              <label>默认汇报部门<input value={settings.defaultReportDepartment} onChange={(event) => setSettings({ ...settings, defaultReportDepartment: event.target.value })} /></label>
              <label>专项资料目录<input value={settings.specialWorkPhotoRoot} onChange={(event) => setSettings({ ...settings, specialWorkPhotoRoot: event.target.value })} placeholder="留空表示暂不配置" /></label>
              <label>界面密度<select value={settings.interfaceDensity} onChange={(event) => setSettings({ ...settings, interfaceDensity: event.target.value as LocalSettings["interfaceDensity"] })}><option value="comfortable">舒适</option><option value="compact">紧凑</option></select></label>
              <label className="settings-check"><input type="checkbox" checked={settings.reduceMotion} onChange={(event) => setSettings({ ...settings, reduceMotion: event.target.checked })} />减少界面动效</label>
              <div className="flex items-center gap-3">
                <button type="button" onClick={save} disabled={saving} className="workspace-gold-button"><FloppyDisk size={17} />{saving ? "保存中..." : "保存设置"}</button>
                <button type="button" onClick={handleExport} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-400 transition hover:border-white/20 hover:text-gray-200">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  导出配置
                </button>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-400 transition hover:border-white/20 hover:text-gray-200">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                  {importing ? "导入中..." : "导入配置"}
                  <input type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { handleImport(f); e.target.value = ""; } }} />
                </label>
              </div>
              {message && <p className={message.includes("失败") || message.includes("不存在") || message.includes("无效") ? "text-danger" : "text-success"}>{message}</p>}
            </section>

            <section className="workspace-form-panel">
              <h2>连接状态</h2>
              <p className="settings-note">这里只显示是否已配置，不返回密钥、口令或连接字符串。点击「测试连接」验证配置是否生效。</p>
              {connections && Object.entries({ feishu: "飞书", deepseek: "DeepSeek", oracle: "Oracle", database: "PostgreSQL" }).map(([key, label]) => {
                const result = testResults[key];
                return (
                  <div className="settings-status" key={key}>
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <CheckCircle size={18} weight={connections[key as keyof Connections] ? "fill" : "regular"} className={connections[key as keyof Connections] ? "text-emerald-400" : "text-gray-600"} />
                      <span>{label}</span>
                      <strong className={connections[key as keyof Connections] ? "text-emerald-400" : "text-gray-500"}>
                        {connections[key as keyof Connections] ? "已配置" : "未配置"}
                      </strong>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {result && (
                        <span className={`text-xs ${result.testing ? "text-gray-500" : result.ok ? "text-emerald-400" : "text-red-400"} ${result.testing ? "" : "max-w-[200px] truncate"}`}>
                          {result.testing ? "测试中..." : result.message}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => testConnection(key)}
                        disabled={!connections[key as keyof Connections] || result?.testing}
                        className="flex items-center gap-1 rounded-md border border-white/10 px-2.5 py-1 text-xs text-gray-500 transition hover:border-white/20 hover:text-gray-300 disabled:opacity-30"
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={result?.testing ? "animate-spin" : ""}><path d="M1 12s1-7 7-7c4 0 6.5 3.5 8 5"/><path d="M1 4v5h5"/><path d="M23 12s-1 7-7 7c-4 0-6.5-3.5-8-5"/><path d="M23 20v-5h-5"/></svg>
                        测试
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {/* ── AI Cost Summary ── */}
        <AiCostSummary />

        {/* ── Audit Log ── */}
        <details className="mb-6 rounded-xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
          <summary
            className="flex cursor-pointer items-center gap-3 px-5 py-3.5 text-sm font-semibold text-gray-300 hover:bg-white/[0.02] select-none"
            onClick={(e) => {
              if (!auditLogs && (e.target as HTMLElement).closest('summary')) {
                fetch("/api/audit-logs?limit=50")
                  .then((r) => r.json())
                  .then((data) => setAuditLogs(data.entries || []))
                  .catch(() => {});
              }
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></svg>
            <span>操作日志</span>
            {auditLogs && <span className="ml-auto text-xs font-normal text-gray-500">{auditLogs.length} 条记录</span>}
          </summary>
          <div className="border-t border-white/[0.04] px-5 py-4">
            {!auditLogs ? (
              <p className="text-xs text-gray-600">加载中...</p>
            ) : auditLogs.length === 0 ? (
              <p className="text-xs text-gray-600">暂无操作记录</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 rounded-lg border border-white/[0.03] px-3 py-2.5">
                    <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
                      log.result === "success" ? "bg-emerald-500" : "bg-red-500"
                    }`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-gray-300">{log.action}</span>
                        <span className="text-[10px] text-gray-600">
                          {new Date(log.timestamp).toLocaleString("zh-CN")}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{log.details}</p>
                      {log.errorMessage && (
                        <p className="text-[10px] text-red-400/70 mt-0.5 font-mono">{log.errorMessage}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </details>
      </div>
    </main>
  );
}

// ── AI Cost Summary Component ────────────────────────────

interface AiCostData {
  pricing?: {
    model: string;
    promptPricePerM: number;
    completionPricePerM: number;
    source: string;
    effectiveDate: string;
    isEstimate: boolean;
  };
  summary: {
    totalGenerations: number;
    totalPromptTokens: number;
    totalCompletionTokens: number;
    totalTokens: number;
    avgDurationMs: number;
    estimatedCostYuan: number;
    estimatedCost: string;
  };
  byPeriod: Array<{
    period: string;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    durationMs: number;
    count: number;
  }>;
  recentRecords: Array<{
    id: string;
    period: string;
    model: string;
    promptTokens: number | null;
    completionTokens: number | null;
    totalTokens: number | null;
    durationMs: number | null;
    retryCount: number | null;
    qualityStatus: string | null;
    status: string;
    createdAt: string;
  }>;
}

function AiCostSummary() {
  const [data, setData] = useState<AiCostData | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const fetchCosts = () => {
    setLoading(true);
    setOpen(true);
    fetch("/api/workstation/ai-costs")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  return (
    <details className="mb-6 rounded-xl border border-white/[0.06] bg-white/[0.02] overflow-hidden" open={open}>
      <summary
        className="flex cursor-pointer items-center gap-3 px-5 py-3.5 text-sm font-semibold text-gray-300 hover:bg-white/[0.02] select-none"
        onClick={(e) => {
          e.preventDefault();
          if (!open) fetchCosts();
          else setOpen(false);
        }}
      >
        <span className="text-emerald-400">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
        </span>
        AI 使用成本
        {data && (
          <span className="text-xs text-gray-500 ml-auto">{data.summary.estimatedCost}</span>
        )}
      </summary>
      <div className="px-5 pb-4">
        {loading && <p className="text-xs text-gray-500 py-4">加载中...</p>}
        {!loading && !data && <p className="text-xs text-gray-500 py-4">暂无数据</p>}
        {!loading && data && (
          <div className="space-y-4">
            {/* Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3">
                <p className="text-[10px] text-gray-600">累计生成次数</p>
                <p className="text-lg font-semibold text-gray-200">{data.summary.totalGenerations}</p>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3">
                <p className="text-[10px] text-gray-600">总 Token 用量</p>
                <p className="text-lg font-semibold text-gray-200">{(data.summary.totalTokens / 1000).toFixed(1)}K</p>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-black/20 p-3">
                <p className="text-[10px] text-gray-600">平均耗时</p>
                <p className="text-lg font-semibold text-gray-200">{(data.summary.avgDurationMs / 1000).toFixed(1)}s</p>
              </div>
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] p-3">
                <p className="text-[10px] text-gray-600">预估成本</p>
                <p className="text-lg font-semibold text-emerald-400">&yen;{data.summary.estimatedCostYuan.toFixed(2)}</p>
              </div>
            </div>

            {/* Pricing info */}
            {data.pricing && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-gray-600">
                <span>
                  模型 <span className="text-gray-400">{data.pricing.model}</span>
                </span>
                <span>
                  输入 <span className="text-gray-400">&yen;{data.pricing.promptPricePerM}/M tokens</span>
                </span>
                <span>
                  输出 <span className="text-gray-400">&yen;{data.pricing.completionPricePerM}/M tokens</span>
                </span>
                {data.pricing.isEstimate && (
                  <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-400/80">预估值</span>
                )}
                <span>
                  生效 <span className="text-gray-500">{data.pricing.effectiveDate}</span>
                </span>
                {data.pricing.source && (
                  <a href={data.pricing.source} target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-400">
                    价格来源
                  </a>
                )}
              </div>
            )}

            {/* Per-period breakdown */}
            {data.byPeriod.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2">按期次统计</h4>
                <div className="space-y-1">
                  {data.byPeriod.map((p) => (
                    <div key={p.period} className="flex items-center justify-between rounded bg-black/20 px-3 py-2">
                      <span className="text-xs text-gray-400">{p.period}</span>
                      <div className="flex items-center gap-4 text-[10px] text-gray-500">
                        <span>{p.count} 次</span>
                        <span>{(p.totalTokens / 1000).toFixed(1)}K tokens</span>
                        <span>{(p.durationMs / 1000).toFixed(1)}s</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent records */}
            {data.recentRecords.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2">最近生成记录</h4>
                <div className="max-h-48 space-y-1 overflow-auto">
                  {data.recentRecords.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded bg-black/20 px-3 py-1.5">
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] text-gray-500">{new Date(r.createdAt).toLocaleString("zh-CN")}</span>
                        <span className="text-[10px] text-gray-400">{r.period}</span>
                        {r.qualityStatus && (
                          <span className={`text-[10px] ${r.qualityStatus === "passed" ? "text-emerald-500" : "text-red-500"}`}>
                            {r.qualityStatus === "passed" ? "质检通过" : "质检失败"}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-gray-600">
                        <span>{r.totalTokens ? `${(r.totalTokens / 1000).toFixed(1)}K` : "-"}</span>
                        <span>{r.durationMs ? `${(r.durationMs / 1000).toFixed(1)}s` : "-"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
