"use client";

import { useReportData } from "@/data/report-context";
import { formatReportPeriod } from "@/lib/report-period";

export default function CoverSlide() {
  const { reportMeta } = useReportData();

  return (
    <div className="slide-shell relative">
      <div className="absolute -right-24 -top-24 h-[30rem] w-[30rem] rounded-full bg-accent/10 blur-3xl" />

      <div className="relative z-10 flex min-h-[72vh] flex-col justify-center">
        <div className="section-kicker reveal">质控复核</div>
        <h1 className="fluid-heading-xl text-text-primary">
          {formatReportPeriod(reportMeta.reportPeriod)}
        </h1>
        <p className="fluid-heading-md mt-8 text-text-primary">
          客服区抄收质量工作汇总
        </p>
        <p className="fluid-heading-md text-text-primary">
          季度汇报
        </p>

        <div className="mt-16 flex items-center gap-10 text-l2 text-text-muted reveal" style={{ animationDelay: "120ms" }}>
          <span className="flex items-center gap-2">
            <span className="font-bold tracking-wider text-text-secondary">汇报期间</span>
            <span>{formatReportPeriod(reportMeta.reportPeriod)}</span>
          </span>
          <span className="h-5 w-px bg-border-subtle" />
          <span className="flex items-center gap-2">
            <span className="font-bold tracking-wider text-text-secondary">汇报部门</span>
            <span>{reportMeta.reportDepartment}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
