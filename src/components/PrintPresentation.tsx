"use client";

import { ReportDataProvider, type ReportData } from "@/data/report-context";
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

interface PrintPresentationProps {
  data: ReportData;
}

export default function PrintPresentation({ data }: PrintPresentationProps) {
  const keyCaseCount = data.includedIssues.filter((i) => i.isKeyCase).length;
  const printData = { ...data, printMode: true };

  return (
    <ReportDataProvider data={printData}>
      <div className="print-slide"><CoverSlide /></div>
      <div className="print-slide"><AgendaSlide /></div>
      <div className="print-slide"><SectionDivider number="01" title="本季度工作概览" /></div>
      <div className="print-slide"><OverviewSlide /></div>
      <div className="print-slide"><SectionDivider number="02" title="问题类型分布及水量影响" /></div>
      <div className="print-slide"><ProblemTypeSlide /></div>
      <div className="print-slide"><SectionDivider number="03" title="重点案例复盘" /></div>
      <div className="print-slide"><WaterVolumeSlide /></div>
      {Array.from({ length: keyCaseCount }, (_, i) => (
        <div className="print-slide" key={`key-detail-${i + 1}`}><RankedCaseDetailSlide rank={i + 1} /></div>
      ))}
      <div className="print-slide"><SectionDivider number="04" title="典型案例复盘" /></div>
      {data.typicalCasePages.map((_, i) => (
        <div className="print-slide" key={`typical-overview-${i}`}><TypicalCaseOverviewSlide page={i + 1} /></div>
      ))}
      {data.typicalCases.map((_, i) => (
        <div className="print-slide" key={`typical-detail-${i}`}><TypicalCaseDetailSlide rank={i + 1} /></div>
      ))}
      <div className="print-slide"><SectionDivider number="05" title="共性问题归纳" /></div>
      <div className="print-slide"><RootCauseSlide /></div>
      <div className="print-slide"><SectionDivider number="06" title="下一步改进措施" /></div>
      <div className="print-slide"><ImprovementSlide /></div>
      <div className="print-slide"><EndSlide /></div>
    </ReportDataProvider>
  );
}
