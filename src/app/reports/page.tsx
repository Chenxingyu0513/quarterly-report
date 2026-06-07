import fs from "fs";
import path from "path";
import Link from "next/link";
import PdfDownloadButton from "@/components/PdfDownloadButton";
import { isPublicArchive } from "@/lib/archive-config";
import { formatReportPeriod } from "@/lib/report-period";

export const metadata = {
  title: "已发布汇报归档",
  description: "按季度归档的客服区抄收质量工作汇报，支持在线查阅和 PDF 下载。",
};

interface PublishedReport {
  slug: string;
  period: string;
  department: string;
  publishedAt: string;
  year: string;
  total: number;
  keyCases: number;
  typicalCases: number;
  totalWaterVolume: number;
  hasPdf: boolean;
}

interface PageProps {
  searchParams: Promise<{ year?: string }>;
}

function getPublishedReports(): PublishedReport[] {
  const baseDir = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports");
  if (!fs.existsSync(baseDir)) return [];

  const dirs = fs.readdirSync(baseDir, { withFileTypes: true });
  const reports: PublishedReport[] = [];

  for (const dir of dirs) {
    if (!dir.isDirectory()) continue;
    if (dir.name.startsWith(".")) continue;
    const metaPath = path.join(baseDir, dir.name, "meta.json");
    if (!fs.existsSync(metaPath)) continue;

    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
      const period = formatReportPeriod(meta.period || dir.name);
      const yearMatch = period.match(/(\d{4})/);
      const year = yearMatch ? yearMatch[1] : "";
      const pdfPath = path.join(baseDir, dir.name, "report.pdf");

      reports.push({
        slug: dir.name,
        period,
        department: meta.department || "客服区",
        publishedAt: meta.publishedAt || "",
        year,
        total: meta.stats?.total || 0,
        keyCases: meta.stats?.keyCases || 0,
        typicalCases: meta.stats?.typicalCases || 0,
        totalWaterVolume: meta.stats?.totalWaterVolume || 0,
        hasPdf: fs.existsSync(pdfPath),
      });
    } catch {
      // skip malformed meta
    }
  }

  return reports.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

function groupByYear(reports: PublishedReport[]): Map<string, PublishedReport[]> {
  const groups = new Map<string, PublishedReport[]>();
  for (const r of reports) {
    const year = r.year || "未知";
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year)!.push(r);
  }
  return new Map([...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])));
}

export default async function ReportsIndexPage({ searchParams }: PageProps) {
  const { year: filterYear } = await searchParams;
  const allReports = getPublishedReports();

  const years = [...new Set(allReports.map((r) => r.year).filter(Boolean))].sort((a, b) => b.localeCompare(a));

  const filteredReports = filterYear
    ? allReports.filter((r) => r.year === filterYear)
    : allReports;

  const totalCases = filteredReports.reduce((s, r) => s + r.total, 0);
  const totalKeyCases = filteredReports.reduce((s, r) => s + r.keyCases, 0);
  const totalWater = filteredReports.reduce((s, r) => s + r.totalWaterVolume, 0);
  const grouped = groupByYear(filteredReports);

  return (
    <div className="min-h-screen bg-[#111214] text-white">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        {/* ── Hero ─────────────────────────────────────────── */}
        <header className="mb-10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h1 className="text-l1 font-bold tracking-tight">
                汇报归档
              </h1>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-l4-xs font-bold tracking-wider text-white/30 uppercase">
                Archive
              </span>
            </div>
            <a
              href="/report-workbench"
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3.5 py-2 text-l4-xs text-white/40 transition hover:border-white/[0.15] hover:text-white/70"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
              返回工作台
            </a>
          </div>
          <p className="mt-2 max-w-xl text-l4-sm leading-relaxed text-white/40">
            客服区抄收质量工作季度汇报归档。发布后内容冻结，可在线查阅或下载 PDF。
          </p>

          {/* ── Global stats ──────────────────────────────── */}
          {allReports.length > 0 && (
            <div className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-l4-sm">
              <div>
                <span className="text-l1 font-bold tracking-tight text-white">
                  {allReports.length}
                </span>
                <span className="ml-1 text-white/40">期汇报</span>
              </div>
              <div className="hidden h-4 w-px bg-white/10 sm:block" />
              <div>
                <span className="text-l1 font-bold tracking-tight text-white">
                  {totalCases}
                </span>
                <span className="ml-1 text-white/40">例审核</span>
              </div>
              {totalKeyCases > 0 && (
                <>
                  <div className="hidden h-4 w-px bg-white/10 sm:block" />
                  <div>
                    <span className="text-l1 font-bold tracking-tight text-amber-400/80">
                      {totalKeyCases}
                    </span>
                    <span className="ml-1 text-white/40">例重点</span>
                  </div>
                </>
              )}
              {totalWater > 0 && (
                <>
                  <div className="hidden h-4 w-px bg-white/10 sm:block" />
                  <div>
                    <span className="text-l1 font-bold tracking-tight text-white">
                      {totalWater.toLocaleString()}
                    </span>
                    <span className="ml-1 text-white/40">吨水量</span>
                  </div>
                </>
              )}
            </div>
          )}
        </header>

        {/* ── Year filter ─────────────────────────────────── */}
        {years.length > 1 && (
          <nav className="mb-8 flex flex-wrap items-center gap-1.5">
            <Link
              href="/reports"
              className={`rounded-lg px-3 py-1.5 text-l4-xs font-bold transition ${
                !filterYear
                  ? "bg-white/15 text-white"
                  : "bg-white/[0.04] text-white/40 hover:bg-white/[0.08] hover:text-white/60"
              }`}
            >
              全部年份
            </Link>
            {years.map((y) => (
              <Link
                key={y}
                href={`/reports?year=${y}`}
                className={`rounded-lg px-3 py-1.5 text-l4-xs font-bold transition ${
                  filterYear === y
                    ? "bg-white/15 text-white"
                    : "bg-white/[0.04] text-white/40 hover:bg-white/[0.08] hover:text-white/60"
                }`}
              >
                {y}
              </Link>
            ))}
          </nav>
        )}

        {/* ── Empty state ─────────────────────────────────── */}
        {allReports.length === 0 && (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] py-20 text-center">
            <p className="text-l4-sm text-white/30">暂无已发布汇报</p>
          </div>
        )}

        {/* ── Report groups ───────────────────────────────── */}
        <div className="space-y-12">
          {[...grouped.entries()].map(([year, reports]) => (
            <section key={year}>
              {/* Year header */}
              <div className="mb-5 flex items-center gap-4">
                <h2 className="text-l4-sm font-bold tracking-widest text-white/25 uppercase">
                  {year}
                </h2>
                <div className="h-px flex-1 bg-white/[0.06]" />
                <span className="text-l4-xs text-white/20">
                  {reports.length}期
                </span>
              </div>

              {/* Cards */}
              <div className="space-y-3">
                {reports.map((report) => {
                  const date = report.publishedAt
                    ? new Date(report.publishedAt).toLocaleDateString("zh-CN", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : "";

                  return (
                    <div
                      key={report.slug}
                      className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition-all hover:border-white/[0.12] hover:bg-white/[0.04] sm:p-5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        {/* Left: info — clickable */}
                        <Link href={`/reports/${report.slug}`} className="min-w-0 flex-1">
                          {/* Period + dept */}
                          <div className="flex items-baseline gap-2">
                            <h3 className="truncate text-l3-sm font-bold text-white/90 group-hover:text-white">
                              {report.period}
                            </h3>
                            <span className="shrink-0 text-l4-xs text-white/25">
                              {report.department}
                            </span>
                          </div>

                          {/* Date */}
                          {date && (
                            <p className="mt-0.5 text-l4-xs text-white/30">
                              {date} 发布
                            </p>
                          )}

                          {/* Stats row */}
                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-l4-xs">
                            <span className="text-white/50">
                              案例{" "}
                              <span className="font-bold text-white/80">
                                {report.total}
                              </span>
                            </span>
                            {report.keyCases > 0 && (
                              <span className="text-white/50">
                                重点{" "}
                                <span className="font-bold text-amber-400/70">
                                  {report.keyCases}
                                </span>
                              </span>
                            )}
                            {report.typicalCases > 0 && (
                              <span className="text-white/50">
                                典型{" "}
                                <span className="font-bold text-white/80">
                                  {report.typicalCases}
                                </span>
                              </span>
                            )}
                            {report.totalWaterVolume > 0 && (
                              <span className="text-white/50">
                                水量{" "}
                                <span className="font-bold text-white/80">
                                  {report.totalWaterVolume.toLocaleString()}
                                </span>
                                吨
                              </span>
                            )}
                          </div>
                        </Link>

                        {/* Right: actions — outside Link */}
                        <div className="flex shrink-0 items-center gap-2 pt-0.5">
                          {!isPublicArchive && report.hasPdf && (
                            <PdfDownloadButton href={`/api/reports/${report.slug}/pdf`} />
                          )}
                          <Link
                            href={`/reports/${report.slug}`}
                            className="text-l4-xs text-white/30 transition group-hover:text-white/50"
                          >
                            查看 &rarr;
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
