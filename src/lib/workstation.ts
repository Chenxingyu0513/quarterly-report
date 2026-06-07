/**
 * Workstation shared library — barrel re-export
 *
 * Domain modules:
 *   workstation-env.ts      — loadEnv, getEnvStatus
 *   workstation-data.ts     — getDataStatus, getReportMeta, loadCustomerMaster,
 *                             parseQualityIssues, updateCaseSelection, DataStatus
 *   workstation-sync.ts     — syncFeishuData
 *   workstation-ai.ts       — generateAiDraft
 *   workstation-publish.ts  — publishReport, getLastPublishInfo, rollbackPublish,
 *                             runImageCheck, generatePdf, and all publish types
 */

export { loadEnv, getEnvStatus } from "./workstation-env";

export {
  getDataStatus,
  getReportMeta,
  loadCustomerMaster,
  parseQualityIssues,
  updateCaseSelection,
  type DataStatus,
} from "./workstation-data";

export { syncFeishuData } from "./workstation-sync";

export { generateAiDraft } from "./workstation-ai";

export {
  publishReport,
  getLastPublishInfo,
  getPublishedCount,
  rollbackPublish,
  hasBackup,
  runImageCheck,
  generatePdf,
  type PublishResult,
  type PublishVerification,
  type LastPublishInfo,
  type RollbackResult,
} from "./workstation-publish";
