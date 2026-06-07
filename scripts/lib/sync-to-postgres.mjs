/**
 * 飞书数据同步到 Postgres（第二阶段：双写）
 *
 * 双写策略：
 * - 飞书原始数据继续写入 TypeScript 文件（现有链路不变）
 * - 同时写入 Postgres 的 report_periods / cases / case_photos / case_selection_states / feishu_sync_records
 * - feishuRecordId：使用飞书真实 record_id（非 registrationNumber）
 * - 以飞书为准的字段：customerName, customerNo, area, problemType, description, waterVolume, waterVolumeStatus, sourceData
 * - CaseSelectionState（方案 A）：每次同步以飞书/TS 数据为准，镜像写入 Postgres
 *   当前阶段 Postgres 不独立维护选择状态，仅作为并行验证层
 *   后续第三阶段切换到 Postgres 后，选择状态才由工作台直接写入 Postgres
 * - 当前期次采用全量镜像：仅在本次案例全部写入成功后，删除飞书中已不存在的旧案例
 * - 已发布历史由 data/published-reports 快照保留，不依赖当前期次案例表
 * - 重复记录：以 (feishuRecordId, reportPeriodId) 复合唯一约束 upsert
 * - 图片记录：每次同步全量替换该 case 的 photos
 */

import { getPrisma } from "./prisma-client.mjs";

/**
 * 同步飞书数据到 Postgres
 * @param {object} params
 * @param {Array} params.records - 飞书原始记录（fetchRecords 返回值）
 * @param {Array} params.issues - transformRecords 后的案例数据
 * @param {string} params.period - 期次标识，如 '2026-q1'
 * @param {string} params.periodTitle - 期次标题，如 '2026年第一季度汇报'
 * @param {number} params.year - 年份
 * @param {number} params.quarter - 季度
 * @returns {object} 同步结果统计
 */
export async function syncToPostgres({ records, issues, period, periodTitle, year, quarter }) {
  const prisma = getPrisma();
  const startedAt = new Date();
  const stats = {
    periodUpserted: false,
    casesCreated: 0,
    casesUpdated: 0,
    casesRemoved: 0,
    photosCreated: 0,
    photosDeleted: 0,
    selectionStatesCreated: 0,
    selectionStatesUpdated: 0,
    syncRecordId: null,
    errors: [],
    failedRecordIds: [],
  };

  try {
    // 1. 确保 report_period 存在
    await prisma.reportPeriod.upsert({
      where: { period },
      create: {
        period,
        title: periodTitle,
        department: "客服区",
        year,
        quarter,
        status: "draft",
        isCurrent: true,
      },
      update: {
        title: periodTitle,
      },
    });
    stats.periodUpserted = true;

    // 获取 reportPeriod ID
    const reportPeriod = await prisma.reportPeriod.findUnique({ where: { period } });
    const existingCases = reportPeriod
      ? await prisma.case.findMany({
          where: { reportPeriodId: reportPeriod.id },
          select: { feishuRecordId: true },
        })
      : [];
    const existingCaseIds = new Set(
      existingCases.map((item) => item.feishuRecordId).filter(Boolean),
    );
    if (!reportPeriod) throw new Error(`找不到期次: ${period}`);

    // 2. 构建飞书 record_id → 原始记录的 Map（用于提取 sourceData）
    const recordMap = new Map();
    for (const rec of records) {
      if (rec.record_id) recordMap.set(rec.record_id, rec);
    }

    // 3. 逐条 upsert cases + case_photos + case_selection_states
    for (const issue of issues) {
      const feishuRecordId = issue.feishuRecordId || `generated-${issue.id}`;
      const now = new Date();

      try {
        // Upsert case
        const caseRecord = await prisma.case.upsert({
          where: {
            feishuRecordId_reportPeriodId: {
              feishuRecordId,
              reportPeriodId: reportPeriod.id,
            },
          },
          create: {
            feishuRecordId,
            reportPeriodId: reportPeriod.id,
            customerName: issue.customerName || "",
            customerNo: issue.registrationNumber || "",
            area: issue.area || "",
            problemType: issue.problemType || "",
            description: issue.description || "",
            waterVolume: issue.waterVolume,
            waterVolumeStatus: mapWaterVolumeStatus(issue.waterVolumeStatus),
            sortOrder: issue.displayOrder || 0,
            sourceData: recordMap.get(feishuRecordId)?.fields || null,
            feishuUpdatedAt: now,
            syncedAt: now,
          },
          update: {
            customerName: issue.customerName || "",
            area: issue.area || "",
            problemType: issue.problemType || "",
            description: issue.description || "",
            waterVolume: issue.waterVolume,
            waterVolumeStatus: mapWaterVolumeStatus(issue.waterVolumeStatus),
            sortOrder: issue.displayOrder || 0,
            sourceData: recordMap.get(feishuRecordId)?.fields || null,
            feishuUpdatedAt: now,
            syncedAt: now,
          },
        });

        // 判断是新建还是更新
        if (existingCaseIds.has(feishuRecordId)) {
          stats.casesUpdated++;
        } else {
          stats.casesCreated++;
          existingCaseIds.add(feishuRecordId);
        }

        // 4. 同步 photos：先删后建
        const deletedPhotos = await prisma.casePhoto.deleteMany({
          where: { caseId: caseRecord.id },
        });
        stats.photosDeleted += deletedPhotos.count;

        if (issue.photos && issue.photos.length > 0) {
          const photoCreates = issue.photos.map((url, idx) => {
            // Extract feishuMediaId from proxy URL: /api/feishu-media/{mediaId}?...
            const mediaMatch = url.match(/\/api\/feishu-media\/([^?]+)/);
            return {
              caseId: caseRecord.id,
              url,
              sortOrder: idx,
              feishuMediaId: mediaMatch ? mediaMatch[1] : null,
            };
          });
          await prisma.casePhoto.createMany({ data: photoCreates });
          stats.photosCreated += photoCreates.length;
        }

        // 5. Upsert case_selection_state（选择状态以飞书为准）
        const selectionData = {
          isIncluded: issue.includedInReport ?? true,
          isKeyCase: issue.isKeyCase ?? false,
          isTypical: issue.isTypicalCase ?? false,
          changedBy: "feishu-sync",
          changedAt: now,
        };

        const existingSelection = await prisma.caseSelectionState.findUnique({
          where: {
            caseId_reportPeriodId: {
              caseId: caseRecord.id,
              reportPeriodId: reportPeriod.id,
            },
          },
        });

        await prisma.caseSelectionState.upsert({
          where: {
            caseId_reportPeriodId: {
              caseId: caseRecord.id,
              reportPeriodId: reportPeriod.id,
            },
          },
          create: {
            caseId: caseRecord.id,
            reportPeriodId: reportPeriod.id,
            ...selectionData,
          },
          update: selectionData,
        });

        if (existingSelection) {
          stats.selectionStatesUpdated++;
        } else {
          stats.selectionStatesCreated++;
        }
      } catch (err) {
        stats.errors.push(`案例 ${issue.registrationNumber}: ${err.message}`);
        stats.failedRecordIds.push(feishuRecordId);
      }
    }

    // 6. 全量同步成功后，清理当前期次中已不在飞书结果内的旧案例。
    // CasePhoto 和 CaseSelectionState 使用级联删除；若本次有失败记录则不清理，
    // 避免把暂时写入失败的有效案例误判为已删除。
    if (stats.errors.length === 0) {
      const incomingRecordIds = issues.map(
        (issue) => issue.feishuRecordId || `generated-${issue.id}`,
      );
      const removed = await prisma.case.deleteMany({
        where: {
          reportPeriodId: reportPeriod.id,
          feishuRecordId: { notIn: incomingRecordIds },
        },
      });
      stats.casesRemoved = removed.count;
    }

    // 7. 写入 feishu_sync_records
    const syncRecord = await prisma.feishuSyncRecord.create({
      data: {
        reportPeriodId: reportPeriod.id,
        syncType: "full",
        status: stats.errors.length === 0 ? "success" : "partial",
        recordCount: issues.length,
        newCount: stats.casesCreated,
        updateCount: stats.casesUpdated,
        failedCount: stats.errors.length,
        failedRecordIds: stats.failedRecordIds,
        errorMessage: stats.errors.length > 0 ? stats.errors.join("; ") : null,
        startedAt,
        completedAt: new Date(),
      },
    });
    stats.syncRecordId = syncRecord.id;
  } catch (err) {
    stats.errors.push(`同步失败: ${err.message}`);
  }

  return stats;
}

/**
 * 验证 Postgres 数据与 TS 数据一致性
 */
export async function verifySyncConsistency({ period, tsCaseCount, tsPhotoCount }) {
  const prisma = getPrisma();
  const results = { passed: true, checks: [] };

  // 检查 1: cases 数量
  const reportPeriod = await prisma.reportPeriod.findUnique({ where: { period } });
  if (!reportPeriod) {
    results.passed = false;
    results.checks.push({ name: "期次存在", passed: false, detail: `找不到期次 ${period}` });
    return results;
  }

  const pgCaseCount = await prisma.case.count({
    where: { reportPeriodId: reportPeriod.id },
  });
  const caseCountOk = pgCaseCount === tsCaseCount;
  results.checks.push({
    name: "案例数一致",
    passed: caseCountOk,
    detail: `TS: ${tsCaseCount}, PG: ${pgCaseCount}`,
  });
  if (!caseCountOk) results.passed = false;

  // 检查 2: photos 数量
  const cases = await prisma.case.findMany({
    where: { reportPeriodId: reportPeriod.id },
    select: { id: true },
  });
  const caseIds = cases.map((c) => c.id);
  const pgPhotoCount = await prisma.casePhoto.count({
    where: { caseId: { in: caseIds } },
  });
  const photoCountOk = pgPhotoCount === tsPhotoCount;
  results.checks.push({
    name: "图片数一致",
    passed: photoCountOk,
    detail: `TS: ${tsPhotoCount}, PG: ${pgPhotoCount}`,
  });
  if (!photoCountOk) results.passed = false;

  // 检查 3: sync record 存在
  const syncRecord = await prisma.feishuSyncRecord.findFirst({
    where: { reportPeriodId: reportPeriod.id },
    orderBy: { createdAt: "desc" },
  });
  results.checks.push({
    name: "同步记录存在",
    passed: !!syncRecord,
    detail: syncRecord ? `ID: ${syncRecord.id}, 状态: ${syncRecord.status}` : "无同步记录",
  });
  if (!syncRecord) results.passed = false;

  // 检查 4: syncedAt 已填写
  const casesWithoutSync = await prisma.case.count({
    where: {
      reportPeriodId: reportPeriod.id,
      syncedAt: null,
    },
  });
  const syncedAtOk = casesWithoutSync === 0;
  results.checks.push({
    name: "syncedAt 已填写",
    passed: syncedAtOk,
    detail: syncedAtOk ? "全部已填写" : `${casesWithoutSync} 条未填写`,
  });
  if (!syncedAtOk) results.passed = false;

  return results;
}

function mapWaterVolumeStatus(status) {
  if (!status) return null;
  if (status.includes("已量化")) return "quantified";
  if (status.includes("暂无法量化")) return "unquantified";
  if (status.includes("不涉及")) return "not_applicable";
  return null;
}
