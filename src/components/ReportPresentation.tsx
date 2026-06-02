"use client";

import { ReportDataProvider, type ReportData } from "@/data/report-context";
import Presentation from "@/components/Presentation";
import SectionDivider from "@/components/SectionDivider";
import CoverSlide from "@/components/slides/CoverSlide";
import AgendaSlide from "@/components/slides/AgendaSlide";
import OverviewSlide from "@/components/slides/OverviewSlide";
import ProblemTypeSlide from "@/components/slides/ProblemTypeSlide";
import WaterVolumeSlide from "@/components/slides/WaterVolumeSlide";
import RankedCaseDetailSlide from "@/components/slides/RankedCaseDetailSlide";
import TypicalCaseOverviewSlide from "@/components/slides/TypicalCaseOverviewSlide";
import TypicalCaseDetailSlide from "@/components/slides/TypicalCaseDetailSlide";
import RootCauseSlide from "@/components/slides/RootCauseSlide";
import ImprovementSlide from "@/components/slides/ImprovementSlide";
import EndSlide from "@/components/slides/EndSlide";

interface ReportPresentationProps {
  data: ReportData;
  badge?: React.ReactNode;
  navOffset?: boolean;
  isPublicArchive?: boolean;
}

export default function ReportPresentation({ data, badge, navOffset, isPublicArchive }: ReportPresentationProps) {
  const keyCaseCount = data.includedIssues.filter((i) => i.isKeyCase).length;

  return (
    <ReportDataProvider data={data} isPublicArchive={isPublicArchive}>
      <div className="relative">
        {badge && <div className="fixed right-4 top-4 z-50">{badge}</div>}
        <Presentation navOffset={navOffset}>
          <CoverSlide />
          <AgendaSlide />
          <SectionDivider number="01" title="本季度工作概览" />
          <OverviewSlide />
          <SectionDivider number="02" title="问题类型分布及水量影响" />
          <ProblemTypeSlide />
          <SectionDivider number="03" title="重点案例复盘" />
          <WaterVolumeSlide />
          {Array.from({ length: keyCaseCount }, (_, i) => (
            <RankedCaseDetailSlide key={`key-detail-${i + 1}`} rank={i + 1} />
          ))}
          <SectionDivider number="04" title="典型案例复盘" />
          {data.typicalCasePages.map((_, i) => (
            <TypicalCaseOverviewSlide key={`typical-overview-${i}`} page={i + 1} />
          ))}
          {data.typicalCases.map((_, i) => (
            <TypicalCaseDetailSlide key={`typical-detail-${i}`} rank={i + 1} />
          ))}
          <SectionDivider number="05" title="共性问题归纳" />
          <RootCauseSlide />
          <SectionDivider number="06" title="下一步改进措施" />
          <ImprovementSlide />
          <EndSlide />
        </Presentation>
      </div>
    </ReportDataProvider>
  );
}
