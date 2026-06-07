import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import Link from "next/link";
import ReportPresentation from "@/components/ReportPresentation";
import PrintButton from "@/components/PrintButton";
import OfflineExportButton from "@/components/OfflineExportButton";
import type { ReportData } from "@/data/report-context";
import { isPublicArchive } from "@/lib/archive-config";
import { formatReportPeriod } from "@/lib/report-period";

interface PageProps {
  params: Promise<{ period: string }>;
}

function loadSnapshot(slug: string): { meta: Record<string, string>; report: ReportData; hasPdf: boolean } | null {
  const baseDir = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports", slug);
  const metaPath = path.join(baseDir, "meta.json");
  const reportPath = path.join(baseDir, "report.json");
  const aiPath = path.join(baseDir, "ai-insights.json");
  const pdfPath = path.join(baseDir, "report.pdf");

  if (!fs.existsSync(metaPath) || !fs.existsSync(reportPath)) return null;

  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
    const reportJson = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    const aiInsights = fs.existsSync(aiPath)
      ? JSON.parse(fs.readFileSync(aiPath, "utf-8"))
      : undefined;

    const reportData: ReportData = {
      reportMeta: reportJson.reportMeta || {
        reportPeriod: meta.period || "",
        reportDepartment: meta.department || "客服区",
      },
      includedIssues: reportJson.includedIssues || [],
      stats: reportJson.stats || {
        totalIssues: 0,
        totalWaterVolume: 0,
        quantifiedIssues: 0,
        unquantifiedIssues: 0,
        noWaterImpact: 0,
      },
      problemTypeStats: reportJson.problemTypeStats || [],
      typicalCases: reportJson.typicalCases || [],
      typicalCasePages: reportJson.typicalCasePages || [],
      CASES_PER_PAGE: reportJson.CASES_PER_PAGE || 6,
      aiInsights,
    };

    return { meta, report: reportData, hasPdf: fs.existsSync(pdfPath) };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { period } = await params;
  const snapshot = loadSnapshot(period);

  if (!snapshot) {
    return { title: "汇报未找到" };
  }

  const periodStr = formatReportPeriod(snapshot.meta.period || snapshot.report.reportMeta.reportPeriod);
  const dept = snapshot.meta.department || snapshot.report.reportMeta.reportDepartment || "客服区";
  const total = snapshot.report.stats.totalIssues;
  const title = `${periodStr} — 抄收质量汇报`;
  const description = `${dept} ${periodStr} 抄收质量工作汇报，共 ${total} 例已审核案例。`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      publishedTime: snapshot.meta.publishedAt || undefined,
      siteName: "抄收质量汇报归档",
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default async function PublishedReportPage({ params }: PageProps) {
  const { period } = await params;
  const snapshot = loadSnapshot(period);

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111214] text-white">
        <div className="text-center">
          <h1 className="text-l1 font-bold">汇报未找到</h1>
          <p className="mt-2 text-l4-sm text-white/50">
            未找到期次「{period}」的已发布汇报。
          </p>
          <Link
            href="/reports"
            className="mt-4 inline-block rounded-lg bg-white/10 px-4 py-2 text-l4-sm hover:bg-white/20"
          >
            返回汇报列表
          </Link>
        </div>
      </div>
    );
  }

  const meta = snapshot.meta;
  const publishedAt = meta.publishedAt
    ? new Date(meta.publishedAt).toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";
  const periodStr = formatReportPeriod(meta.period || snapshot.report.reportMeta.reportPeriod);
  const department = meta.department || snapshot.report.reportMeta.reportDepartment || "客服区";

  return (
    <div className="report-page-root min-h-screen bg-[#111214]">
      {/* Fixed nav bar */}
      <nav
        id="report-nav"
        className="fixed left-0 right-0 top-0 z-[70] border-b border-white/10 bg-[#111214]/95 backdrop-blur-sm"
      >
        {/* Primary row */}
        <div className="flex h-12 items-center justify-between gap-2 px-3 sm:h-14 sm:px-6">
          {/* Left: back link */}
          <Link
            href="/reports"
            className="flex shrink-0 items-center gap-1 text-l4-xs text-white/50 transition hover:text-white/70 sm:text-l4-sm"
          >
            <span className="text-white/30">&larr;</span>
            <span className="hidden sm:inline">归档列表</span>
          </Link>

          {/* Center: report info — sm+ only */}
          <div className="hidden min-w-0 flex-1 items-center justify-center gap-2 text-l4-sm text-white/60 sm:flex">
            <span className="truncate font-bold text-white/80">{periodStr}</span>
            <span className="shrink-0 text-white/20">|</span>
            <span className="shrink-0">{department}</span>
            {publishedAt && (
              <>
                <span className="shrink-0 text-white/20">|</span>
                <span className="shrink-0 text-white/40">{publishedAt}</span>
              </>
            )}
          </div>

          {/* Right: actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!isPublicArchive && snapshot.hasPdf && (
              <a
                href={`/api/reports/${period}/pdf`}
                className="rounded-md bg-white/5 px-2 py-1 text-l4-xs font-bold text-white/50 transition hover:bg-white/10 hover:text-white/70 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-l4-xs"
              >
                <span className="sm:hidden">PDF</span>
                <span className="hidden sm:inline">下载 PDF</span>
              </a>
            )}
            {!isPublicArchive && <PrintButton href={`/reports/${period}/print`} />}
            {!isPublicArchive && <OfflineExportButton slug={period} />}
          </div>
        </div>

        {/* Mobile secondary row — period/dept info visible when center is hidden */}
        <div className="flex items-center justify-center border-t border-white/5 py-1 sm:hidden">
          <div className="flex items-center gap-2 text-l4-xs text-white/50">
            <span className="font-bold text-white/70">{periodStr}</span>
            <span className="text-white/15">|</span>
            <span>{department}</span>
            {publishedAt && (
              <>
                <span className="text-white/15">|</span>
                <span className="text-white/40">{publishedAt}</span>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Print styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          #report-nav { display: none !important; }
          html, body {
            overflow: visible !important;
            height: auto !important;
            background: #111214 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .report-page-root {
            min-height: auto !important;
          }
          .presentation, .presentation.has-nav-offset {
            position: static !important;
            width: auto !important;
            height: auto !important;
            overflow: visible !important;
            margin-top: 0 !important;
          }
          .presentation .slide {
            position: relative !important;
            inset: auto !important;
            opacity: 1 !important;
            transform: none !important;
            pointer-events: auto !important;
            display: flex !important;
            min-height: 100vh !important;
            page-break-after: always !important;
            page-break-inside: avoid !important;
            background: #111214 !important;
          }
          .presentation .slide:last-child {
            page-break-after: auto !important;
          }
          .nav-controls { display: none !important; }
          .noise-overlay { display: none !important; }
        }
      ` }} />

      {/* Presentation with nav offset */}
      <ReportPresentation data={snapshot.report} navOffset isPublicArchive={isPublicArchive} />
    </div>
  );
}
