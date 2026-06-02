"use client";

import { createContext, useContext, ReactNode } from "react";
import type { QualityIssue } from "./quality-issues";

// ── 数据形状 ──────────────────────────────────────────────

export interface ReportStats {
  totalIssues: number;
  totalWaterVolume: number;
  quantifiedIssues: number;
  unquantifiedIssues: number;
  noWaterImpact: number;
}

export interface ProblemTypeStat {
  name: string;
  count: number;
  percentage: number;
}

export interface ReportMetaShape {
  reportPeriod: string;
  reportDepartment: string;
  generatedAt?: string;
}

export interface InsightItem {
  title: string;
  desc: string;
}

export interface ReportData {
  reportMeta: ReportMetaShape;
  includedIssues: QualityIssue[];
  stats: ReportStats;
  problemTypeStats: ProblemTypeStat[];
  typicalCases: QualityIssue[];
  typicalCasePages: QualityIssue[][];
  CASES_PER_PAGE: number;
  aiInsights?: {
    rootCauses: InsightItem[];
    improvements: InsightItem[];
  };
  printMode?: boolean;
}

// ── Context ───────────────────────────────────────────────

interface ReportDataContextValue {
  data: ReportData;
  isPublicArchive?: boolean;
}

const ReportDataContext = createContext<ReportDataContextValue | null>(null);

// ── Provider ──────────────────────────────────────────────

export function ReportDataProvider({
  data,
  isPublicArchive,
  children,
}: {
  data: ReportData;
  isPublicArchive?: boolean;
  children: ReactNode;
}) {
  return (
    <ReportDataContext.Provider value={{ data, isPublicArchive }}>
      {children}
    </ReportDataContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────

export function useReportData(): ReportData {
  const ctx = useContext(ReportDataContext);
  if (ctx) return ctx.data;

  // Fallback: no provider — load from static modules (for backwards compatibility)
  // This path should only be hit in development or by components outside any provider
  throw new Error(
    "useReportData() must be used within a <ReportDataProvider>. " +
    "If you see this error, the page is not wrapping slides in a provider.",
  );
}

/** 获取当前是否为公开归档模式（仅在 ReportDataProvider 内可用） */
export function useIsPublicArchive(): boolean {
  const ctx = useContext(ReportDataContext);
  return ctx?.isPublicArchive ?? false;
}
