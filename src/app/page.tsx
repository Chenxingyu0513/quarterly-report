"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  BookOpenText,
  ChartLineUp,
  CheckCircle,
  FolderOpen,
  GearSix,
  ShieldCheck,
  Sparkle,
} from "@phosphor-icons/react";
import WorkstationNav from "@/components/WorkstationNav";
import { workstationNavigation } from "@/lib/workstation-navigation";
import { formatReportPeriod } from "@/lib/report-period";

interface DashboardData {
  cases?: {
    summary?: {
      total: number;
      included: number;
      keyCases: number;
      typicalCases: number;
    };
    reportPeriodTitle?: string;
  };
  status?: {
    archive?: {
      publishedCount?: number;
      lastPublish?: {
        period?: string;
        slug?: string;
        publishedAt?: string;
      };
    };
  };
  special?: {
    configured: boolean;
    folderCount: number;
    photoCount: number;
  };
}

const moduleMeta = {
  cases: { desc: "查看案例，调整纳入状态、重点案例和典型案例", badge: "可用", icon: FolderOpen, primary: false },
  report: { desc: "按前置关系完成数据、案例、AI 内容确认与发布", badge: "当前任务", icon: ChartLineUp, primary: true },
  special: { desc: "只读核对计量部门防险表资料，不承担安装与验收", badge: "只读", icon: ShieldCheck, primary: false },
  archive: { desc: "查看已经冻结的季度汇报、PDF 与离线版", badge: "可用", icon: Archive, primary: false },
  knowledge: { desc: "检索专业术语、质控项目、风险标签和表达边界", badge: "可用", icon: BookOpenText, primary: false },
  settings: { desc: "管理资料目录、默认部门和界面偏好", badge: "可用", icon: GearSix, primary: false },
} as const;

const modules = workstationNavigation
  .filter((item) => item.id !== "home")
  .map((item) => ({ ...item, title: item.label, ...moduleMeta[item.id] }));

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/workstation/cases").then((response) => response.ok ? response.json() : null),
      fetch("/api/workstation/status").then((response) => response.ok ? response.json() : null),
      fetch("/api/special-work").then((response) => response.ok ? response.json() : null),
    ]).then(([cases, status, special]) => {
      if (!cancelled) setData({ cases, status, special });
    });
    return () => { cancelled = true; };
  }, []);

  const summary = data.cases?.summary;
  const lastPublish = data.status?.archive?.lastPublish;

  return (
    <main className="workstation-shell">
      <WorkstationNav current="home" />
      <div className="workstation-content">
        <header className="workspace-hero">
          <div>
            <div className="workspace-eyebrow"><Sparkle size={14} weight="fill" /> QUALITY CONTROL WORKSPACE</div>
            <h1>把本期质控事实<br />整理成可核验的汇报</h1>
            <p>
              案例、AI 总结和发布结果都以实际保存状态为准。防险表安装与验收由计量部门负责，本工作台仅记录客服区发现、上报和协同情况。
            </p>
          </div>
          <Link href="/report-workbench" className="workspace-hero-action">
            继续本期汇报 <ArrowUpRight size={18} weight="bold" />
          </Link>
        </header>

        <section className="workspace-metrics">
          <Metric
            label="当前案例"
            value={summary?.total ?? "—"}
            note={data.cases?.reportPeriodTitle || "当前期次"}
          />
          <Metric label="纳入汇报" value={summary?.included ?? "—"} note={`重点 ${summary?.keyCases ?? 0} · 典型 ${summary?.typicalCases ?? 0}`} active />
          <Metric label="协同资料" value={data.special?.configured ? data.special.photoCount : "未配置"} note={data.special?.configured ? `${data.special.folderCount} 个目录 · 只读` : "计量资料目录未配置"} />
          <Metric label="汇报归档" value={data.status?.archive?.publishedCount ?? 0} note={lastPublish?.period ? `最近 ${formatReportPeriod(lastPublish.period)}` : "暂无归档"} />
        </section>

        <div className="workspace-grid">
          <section className="workspace-module-panel">
            <div className="workspace-panel-heading">
              <div>
                <span>工作空间</span>
                <h2>选择接下来要处理的内容</h2>
              </div>
              <span className="workspace-panel-count">06</span>
            </div>
            <div className="workspace-module-list">
            {modules.map((module) => {
              const ModuleIcon = module.icon;
              const content = (
                <>
                  <div className={`workspace-module-icon ${module.primary ? "is-primary" : ""}`}>
                    <ModuleIcon size={20} weight={module.primary ? "fill" : "regular"} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <h3>{module.title}</h3>
                      <span className={module.primary ? "is-primary" : ""}>{module.badge}</span>
                    </div>
                    <p>{module.desc}</p>
                  </div>
                  <ArrowUpRight className="workspace-module-arrow" size={18} />
                </>
              );
              return (
                <Link key={module.title} href={module.href} className={`workspace-module-row ${module.primary ? "is-primary" : ""}`}>{content}</Link>
              );
            })}
            </div>
          </section>

          <aside className="workspace-side-panel">
            <div className="workspace-panel-heading">
              <div>
                <span>本期状态</span>
                <h2>{data.cases?.reportPeriodTitle || "等待同步期次"}</h2>
              </div>
              <CheckCircle size={24} weight="duotone" />
            </div>
            <div className="workspace-status-list">
              <StatusLine label="案例数据" value={summary?.total ? `${summary.total} 例已载入` : "等待同步"} done={!!summary?.total} />
              <StatusLine label="案例范围" value={summary?.included ? `${summary.included} 例已纳入` : "等待确认"} done={!!summary?.included} />
              <StatusLine label="最近发布" value={formatReportPeriod(lastPublish?.period) || "尚未发布"} done={!!lastPublish?.period} />
              <StatusLine label="计量协同资料" value="只读，不承担安装验收" done={data.special?.configured} neutral />
            </div>
            <Link href="/report-workbench" className="workspace-side-action">
              打开完整流程 <ArrowUpRight size={16} />
            </Link>
          </aside>
        </div>

        {lastPublish?.slug && (
          <section className="workspace-latest">
            <div>
              <span>最近发布</span>
              <strong>{formatReportPeriod(lastPublish.period)}</strong>
            </div>
            <div className="flex gap-2">
              <Link href={`/reports/${lastPublish.slug}`}>查看归档</Link>
              <Link href="/report-workbench" className="is-primary">继续工作</Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Metric({ label, value, note, active = false }: { label: string; value: string | number; note: string; active?: boolean }) {
  return (
    <div className={`workspace-metric ${active ? "is-active" : ""}`}>
      <div>{label}</div>
      <strong>{value}</strong>
      <span>{note}</span>
    </div>
  );
}

function StatusLine({ label, value, done, neutral = false }: { label: string; value: string; done?: boolean; neutral?: boolean }) {
  return (
    <div className="workspace-status-line">
      <span className={`workspace-status-dot ${done ? "is-done" : ""} ${neutral ? "is-neutral" : ""}`} />
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}
