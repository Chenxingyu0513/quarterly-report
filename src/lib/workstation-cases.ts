import "server-only";

import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { getPrisma } from "@/lib/prisma";
import { updateCaseSelection } from "@/lib/workstation";

const QUALITY_ISSUES_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), "src", "data", "quality-issues.ts");
const REPORT_META_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), "src", "data", "report-meta.ts");
const WORKFLOW_STATE_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "workflow-state.json");

export type WorkstationCaseId = string | number;

export interface WorkstationCase {
  id: WorkstationCaseId;
  registrationNumber: string;
  customerName: string;
  area: string;
  problemType: string;
  waterVolume: number | null;
  waterVolumeStatus: string;
  isKeyCase: boolean;
  isTypicalCase: boolean;
  includedInReport: boolean;
  photos: number;
}

export interface CaseSelectionUpdate {
  id: WorkstationCaseId;
  isIncluded: boolean;
  isKeyCase: boolean;
  isTypical: boolean;
}

export interface WorkflowConfirmation {
  reportPeriod: string;
  selectionFingerprint: string;
  sourceRevision: string;
  confirmedAt: string;
  caseCount: number;
}

interface WorkflowState {
  caseConfirmation?: WorkflowConfirmation;
}

export interface WorkstationCasesResult {
  cases: WorkstationCase[];
  reportPeriod: string;
  reportPeriodTitle: string;
  summary: {
    total: number;
    included: number;
    keyCases: number;
    includedKeyCases: number;
    typicalCases: number;
    includedTypicalCases: number;
    withPhotos: number;
  };
  selectionFingerprint: string;
  sourceRevision: string;
  confirmation: {
    valid: boolean;
    confirmedAt?: string;
  };
}

type WorkstationDataSource = "postgres" | "legacy";

export function getWorkstationDataSource(): WorkstationDataSource {
  const source = process.env.WORKSTATION_DATA_SOURCE || "legacy";
  if (source !== "postgres" && source !== "legacy") {
    throw new Error(
      `WORKSTATION_DATA_SOURCE 必须是 postgres 或 legacy，当前值为 ${source}`,
    );
  }
  return source;
}

function buildResult(
  cases: WorkstationCase[],
  reportPeriod: string,
  reportPeriodTitle: string,
  sourceRevision: string,
): WorkstationCasesResult {
  const included = cases.filter((item) => item.includedInReport);
  const selectionFingerprint = createSelectionFingerprint(reportPeriod, cases);
  const savedConfirmation = readWorkflowState().caseConfirmation;
  const confirmationValid =
    !!savedConfirmation &&
    savedConfirmation.reportPeriod === reportPeriod &&
    savedConfirmation.selectionFingerprint === selectionFingerprint &&
    savedConfirmation.sourceRevision === sourceRevision &&
    savedConfirmation.caseCount === cases.length;
  return {
    cases,
    reportPeriod,
    reportPeriodTitle,
    summary: {
      total: cases.length,
      included: included.length,
      keyCases: cases.filter((item) => item.isKeyCase).length,
      includedKeyCases: included.filter((item) => item.isKeyCase).length,
      typicalCases: cases.filter((item) => item.isTypicalCase).length,
      includedTypicalCases: included.filter((item) => item.isTypicalCase).length,
      withPhotos: cases.filter((item) => item.photos > 0).length,
    },
    selectionFingerprint,
    sourceRevision,
    confirmation: {
      valid: confirmationValid,
      confirmedAt: confirmationValid ? savedConfirmation.confirmedAt : undefined,
    },
  };
}

function createSelectionFingerprint(
  reportPeriod: string,
  cases: WorkstationCase[],
) {
  const payload = cases
    .map((item) => [
      String(item.id),
      item.includedInReport ? "1" : "0",
      item.isKeyCase ? "1" : "0",
      item.isTypicalCase ? "1" : "0",
    ].join(":"))
    .sort()
    .join("|");
  return createHash("sha256")
    .update(`${reportPeriod}\n${payload}`)
    .digest("hex");
}

function getLegacySourceRevision() {
  if (!fs.existsSync(QUALITY_ISSUES_PATH)) return "missing";
  const stat = fs.statSync(QUALITY_ISSUES_PATH);
  return `${stat.size}:${stat.mtimeMs}`;
}

function readWorkflowState(): WorkflowState {
  if (!fs.existsSync(WORKFLOW_STATE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(WORKFLOW_STATE_PATH, "utf8")) as WorkflowState;
  } catch {
    return {};
  }
}

function writeWorkflowState(state: WorkflowState) {
  fs.mkdirSync(path.dirname(WORKFLOW_STATE_PATH), { recursive: true });
  const tempPath = `${WORKFLOW_STATE_PATH}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  fs.renameSync(tempPath, WORKFLOW_STATE_PATH);
}

function parseLegacyCases(): WorkstationCase[] {
  if (!fs.existsSync(QUALITY_ISSUES_PATH)) return [];

  const content = fs.readFileSync(QUALITY_ISSUES_PATH, "utf8");
  const cases: WorkstationCase[] = [];
  const regex = /\{\s*id:\s*(\d+)[^}]*\}/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    const objectText = match[0];
    const extractText = (key: string) =>
      objectText.match(new RegExp(`${key}:\\s*"([^"]*)"`))?.[1] || "";
    const extractNumber = (key: string) => {
      const value = objectText.match(
        new RegExp(`${key}:\\s*(\\d+(?:\\.\\d+)?|null)`),
      )?.[1];
      return !value || value === "null" ? null : Number(value);
    };
    const extractBoolean = (key: string) =>
      objectText.match(new RegExp(`${key}:\\s*(true|false)`))?.[1] === "true";
    const photosText = objectText.match(/photos:\s*\[([^\]]*)\]/)?.[1] || "";

    cases.push({
      id: Number(match[1]),
      registrationNumber: extractText("registrationNumber"),
      customerName: extractText("customerName"),
      area: extractText("area"),
      problemType: extractText("problemType"),
      waterVolume: extractNumber("waterVolume"),
      waterVolumeStatus: extractText("waterVolumeStatus"),
      isKeyCase: extractBoolean("isKeyCase"),
      isTypicalCase: extractBoolean("isTypicalCase"),
      includedInReport: extractBoolean("includedInReport"),
      photos: (photosText.match(/"/g) || []).length / 2,
    });
  }

  return cases;
}

function getLegacyReportPeriod() {
  if (!fs.existsSync(QUALITY_ISSUES_PATH)) return "";
  const content = fs.readFileSync(QUALITY_ISSUES_PATH, "utf8");
  return content.match(/reportPeriod:\s*"([^"]*)"/)?.[1] || "";
}

async function getPostgresCases(period?: string): Promise<WorkstationCasesResult> {
  const prisma = getPrisma();
  const reportPeriod = period
    ? await prisma.reportPeriod.findUnique({ where: { period } })
    : await prisma.reportPeriod.findFirst({
        where: { isCurrent: true },
        orderBy: { updatedAt: "desc" },
      });

  const resolvedPeriod =
    reportPeriod ??
    (period
      ? null
      : await prisma.reportPeriod.findFirst({ orderBy: { updatedAt: "desc" } }));

  if (!resolvedPeriod) {
    throw new Error(period ? `找不到汇报期次 ${period}` : "PostgreSQL 中没有可用的汇报期次");
  }

  const records = await prisma.case.findMany({
    where: { reportPeriodId: resolvedPeriod.id },
    include: {
      photos: { select: { id: true } },
      selectionStates: {
        where: { reportPeriodId: resolvedPeriod.id },
        take: 1,
      },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  const cases: WorkstationCase[] = records.map((record) => {
    const selection = record.selectionStates[0];
    return {
      id: record.id,
      registrationNumber: record.customerNo || "",
      customerName: record.customerName,
      area: record.area || "",
      problemType: record.problemType,
      waterVolume: record.waterVolume,
      waterVolumeStatus: record.waterVolumeStatus || "",
      isKeyCase: selection?.isKeyCase ?? false,
      isTypicalCase: selection?.isTypical ?? false,
      includedInReport: selection?.isIncluded ?? true,
      photos: record.photos.length,
    };
  });

  return buildResult(
    cases,
    resolvedPeriod.period,
    resolvedPeriod.title || resolvedPeriod.period,
    records.reduce(
      (latest, record) =>
        record.updatedAt.getTime() > latest
          ? record.updatedAt.getTime()
          : latest,
      resolvedPeriod.updatedAt.getTime(),
    ).toString(),
  );
}

export async function getWorkstationCases(period?: string) {
  if (getWorkstationDataSource() === "postgres") {
    return getPostgresCases(period);
  }

  const reportPeriod = getLegacyReportPeriod();
  return buildResult(
    parseLegacyCases(),
    reportPeriod,
    reportPeriod,
    getLegacySourceRevision(),
  );
}

async function savePostgresSelections(
  reportPeriod: string,
  updates: CaseSelectionUpdate[],
) {
  const prisma = getPrisma();
  const period = await prisma.reportPeriod.findUnique({
    where: { period: reportPeriod },
    select: { id: true },
  });
  if (!period) throw new Error(`找不到汇报期次 ${reportPeriod}`);

  const caseIds = updates.map((item) => String(item.id));
  const matchingCases = await prisma.case.findMany({
    where: { id: { in: caseIds }, reportPeriodId: period.id },
    select: { id: true },
  });
  if (matchingCases.length !== new Set(caseIds).size) {
    throw new Error("部分案例不存在或不属于当前汇报期次");
  }

  const now = new Date();
  if (updates.length > 0) {
    await prisma.$transaction(
      updates.map((item) =>
      prisma.caseSelectionState.upsert({
        where: {
          caseId_reportPeriodId: {
            caseId: String(item.id),
            reportPeriodId: period.id,
          },
        },
        create: {
          caseId: String(item.id),
          reportPeriodId: period.id,
          isIncluded: item.isIncluded,
          isKeyCase: item.isKeyCase,
          isTypical: item.isTypical,
          changedBy: "workstation",
          changedAt: now,
        },
        update: {
          isIncluded: item.isIncluded,
          isKeyCase: item.isKeyCase,
          isTypical: item.isTypical,
          changedBy: "workstation",
          changedAt: now,
        },
      }),
      ),
    );
  }

  return updates.length;
}

function saveLegacySelections(
  reportPeriod: string,
  updates: CaseSelectionUpdate[],
) {
  if (updates.some((item) => typeof item.id !== "number")) {
    throw new Error("legacy 数据源仅支持数字案例 ID");
  }

  return updateCaseSelection(
    updates.map((item) => ({
      id: item.id as number,
      isIncluded: item.isIncluded,
      isKeyCase: item.isKeyCase,
      isTypical: item.isTypical,
    })),
  );
}

export async function saveWorkstationCaseSelections(
  reportPeriod: string,
  updates: CaseSelectionUpdate[],
) {
  let updated: number;
  if (getWorkstationDataSource() === "postgres") {
    updated = await savePostgresSelections(reportPeriod, updates);
  } else {
    updated = saveLegacySelections(reportPeriod, updates);
  }

  const confirmedAt = new Date().toISOString();
  const metaTs = `// This file is auto-generated by the workstation.

export const reportMeta = {
  reportPeriod: ${JSON.stringify(reportPeriod)},
  reportDepartment: "质控部门",
  generatedAt: ${JSON.stringify(confirmedAt)},
};
`;
  fs.writeFileSync(REPORT_META_PATH, metaTs, "utf8");

  // Dual-write runtime JSON for production persistence
  const runtimeDir = path.join(process.cwd(), "data", "runtime");
  if (!fs.existsSync(runtimeDir)) fs.mkdirSync(runtimeDir, { recursive: true });
  fs.writeFileSync(
    path.join(runtimeDir, "report-meta.json"),
    JSON.stringify({
      reportPeriod,
      reportDepartment: "质控部门",
      generatedAt: confirmedAt,
    }, null, 2),
    "utf-8",
  );

  const current = await getWorkstationCases(reportPeriod);
  writeWorkflowState({
    ...readWorkflowState(),
    caseConfirmation: {
      reportPeriod,
      selectionFingerprint: current.selectionFingerprint,
      sourceRevision: current.sourceRevision,
      confirmedAt,
      caseCount: current.cases.length,
    },
  });

  return {
    updated,
    confirmation: {
      valid: true,
      confirmedAt,
    },
  };
}
