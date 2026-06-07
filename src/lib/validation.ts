import { z } from "zod";
import { NextResponse } from "next/server";

/**
 * Wrap a Zod schema around a request.json() parse.
 * Returns typed data on success, or a 400 response on failure.
 */
export async function validateJson<T>(
  request: Request,
  schema: z.ZodSchema<T>,
): Promise<{ data: T; error: null } | { data: null; error: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      data: null,
      error: NextResponse.json(
        { success: false, error: "请求体不是有效 JSON" },
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } },
      ),
    };
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    const firstError = result.error.issues[0];
    const message = firstError
      ? `${firstError.path.join(".")}: ${firstError.message}`
      : "请求参数校验失败";
    return {
      data: null,
      error: NextResponse.json(
        { success: false, error: message },
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } },
      ),
    };
  }

  return { data: result.data, error: null };
}

// ─── Shared schemas ────────────────────────────────────────────

export const InsightItem = z.object({
  title: z.string().min(1, "标题不能为空"),
  desc: z.string().min(1, "描述不能为空"),
});

export const CaseSelection = z.object({
  id: z.union([z.string(), z.number()]),
  isIncluded: z.boolean(),
  isKeyCase: z.boolean(),
  isTypical: z.boolean(),
});

// ─── Route-specific schemas ────────────────────────────────────

export const LoginBody = z.object({
  password: z.string().min(1, "口令不能为空"),
});

export const AiInsightsBody = z.object({
  rootCauses: z.array(InsightItem).min(1, "rootCauses 不能为空"),
  improvements: z.array(InsightItem).min(1, "improvements 不能为空"),
  reportPeriod: z.string().optional(),
  action: z.enum(["polish", "confirm"]).optional(),
});

export const WorkstationCasesBody = z.object({
  reportPeriod: z.string().min(1, "reportPeriod 不能为空"),
  selectedCases: z.array(CaseSelection).min(1, "selectedCases 不能为空"),
});

export const KnowledgeEntryBody = z.object({
  categorySlug: z.string().min(1),
  slug: z.string().min(1).refine((value) => !/[\\/]/.test(value), {
    message: "slug 不能包含路径分隔符",
  }),
  name: z.string().min(1),
  content: z.string().min(1),
  aliases: z.array(z.string()).optional(),
  riskLevel: z.string().optional(),
  createdBy: z.string().optional(),
});

export const KnowledgeUpdateBody = z.object({
  name: z.string().min(1).optional(),
  content: z.string().min(1).optional(),
  aliases: z.array(z.string()).optional(),
  riskLevel: z.string().optional(),
  structuredData: z.unknown().optional(),
  changeReason: z.string().optional(),
  createdBy: z.string().optional(),
});

export const SettingsBody = z.object({
  defaultReportDepartment: z.string().min(1),
  specialWorkPhotoRoot: z.string().min(1),
  interfaceDensity: z.enum(["comfortable", "compact"]),
  reduceMotion: z.boolean(),
});

export const RollbackBody = z.object({
  slug: z.string().min(1, "slug 不能为空"),
});

export const SpecialWorkPhotoBody = z.object({
  photoRoot: z.string().min(1, "照片根目录不能为空"),
});

export const TestConnectionBody = z.object({
  type: z.enum(["deepseek", "feishu", "oracle", "database"]),
});

export const KnowledgeBatchBody = z.object({
  action: z.enum(["status", "delete"]),
  slugs: z.array(z.string()).min(1, "slugs 不能为空"),
  status: z.string().optional(),
});

export const KnowledgePolishBody = z.object({
  text: z.string().min(1, "文本不能为空"),
});

export const SpecialWorkBody = z.object({
  action: z.string().min(1),
  period: z.string().optional(),
});

export const OfflineExportBody = z.object({
  slug: z.string().min(1),
});

export const AuditLogQuery = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  action: z.string().optional(),
  reportPeriod: z.string().optional(),
});
