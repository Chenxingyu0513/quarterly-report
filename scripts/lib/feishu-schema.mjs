/**
 * 飞书多维表格字段 schema 校验共享模块
 *
 * 供 prepare-report、sync-feishu、check-feishu-schema 复用
 */

// ─── 飞书 API ──────────────────────────────────────────────

export async function getTenantToken(appId, appSecret) {
  const res = await fetch("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
  });
  const data = await res.json();
  if (data.code !== 0) {
    throw new Error(`获取 token 失败: code=${data.code} msg=${data.msg}`);
  }
  return data.tenant_access_token;
}

export async function fetchFields(token, appToken, tableId) {
  const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/fields`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (data.code !== 0) {
    throw new Error(`读取字段列表失败: code=${data.code} msg=${data.msg}`);
  }
  return (data.data?.items || []).map((item) => item.field_name);
}

export async function fetchRecords(token, appToken, tableId) {
  const records = [];
  let pageToken = "";
  do {
    const url = new URL(`https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records`);
    url.searchParams.set("page_size", "100");
    if (pageToken) url.searchParams.set("page_token", pageToken);
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.code !== 0) {
      throw new Error(`读取表格失败: code=${data.code} msg=${data.msg}`);
    }
    records.push(...(data.data?.items || []));
    pageToken = data.data?.page_token || "";
  } while (pageToken);
  return records;
}

// ─── 字段常量 ──────────────────────────────────────────────

// sync-feishu 的必填字段（不含汇报期次）
export const REQUIRED_FIELDS_SYNC = [
  "注册号",
  "抄表问题类型",
  "是否涉及水量",
  "情况说明/备注",
  "处理状态/整改动作",
];

// prepare-report 的必填字段（含汇报期次）
export const REQUIRED_FIELDS_PREPARE = [
  ...REQUIRED_FIELDS_SYNC,
  "汇报期次",
];

export const OPTIONAL_FIELDS = [
  "涉及水量吨数",
  "现场复核照片_1",
  "现场复核照片_2",
  "现场复核照片_3",
  "现场复核照片_4",
  "是否纳入本期汇报",
  "是否重点案例",
  "是否典型案例",
  "展示顺序",
  "复核时间",
];

// 不要求飞书表填写的字段（来自 customer-master.csv）
export const CUSTOMER_MASTER_FIELDS = ["客服区", "户名", "装表位置"];

// ─── 建表清单（三组展示） ──────────────────────────────────

export const FIELD_CHECKLIST = {
  required: {
    title: "同事表单必填",
    fields: [
      { name: "注册号", type: "单行文本", note: "水表注册编号" },
      { name: "抄表问题类型", type: "单选", note: "水量异常不解码/翻拍/随意估数/错抄误读/长期不开账/有表未验/合规性排查/其他" },
      { name: "是否涉及水量", type: "单选", note: "涉及，已量化 / 涉及，暂无法量化 / 不涉及水量影响" },
      { name: "情况说明/备注", type: "多行文本", note: "问题经过、发现方式、整改情况" },
      { name: "处理状态/整改动作", type: "多行文本", note: "后续整改动作" },
      { name: "汇报期次", type: "单行文本", note: "如 2026Q1" },
    ],
  },
  optional: {
    title: "同事表单可选/附件",
    fields: [
      { name: "涉及水量吨数", type: "数字", note: "已量化时填吨数" },
      { name: "现场复核照片_1", type: "附件", note: "按需上传" },
      { name: "现场复核照片_2", type: "附件", note: "按需上传" },
      { name: "现场复核照片_3", type: "附件", note: "按需上传" },
      { name: "现场复核照片_4", type: "附件", note: "按需上传" },
      { name: "复核时间", type: "单行文本", note: "格式如 2026-05-31" },
    ],
  },
  manager: {
    title: "项目负责人维护",
    fields: [
      { name: "是否纳入本期汇报", type: "复选框", note: "勾选后进入汇报" },
      { name: "是否重点案例", type: "复选框", note: "勾选后进入重点案例复盘" },
      { name: "是否典型案例", type: "复选框", note: "勾选后进入典型案例复盘" },
      { name: "展示顺序", type: "数字", note: "数字越小越靠前，可选" },
    ],
  },
};

// ─── 建表清单打印 ──────────────────────────────────────────

export function printFieldChecklist() {
  console.log("");
  console.log("=== 新案例收集表字段清单 ===");
  for (const group of Object.values(FIELD_CHECKLIST)) {
    console.log(`\n【${group.title}】`);
    for (const f of group.fields) {
      console.log(`  ${f.name}（${f.type}）${f.note ? " — " + f.note : ""}`);
    }
  }
  console.log(`\n【不需要飞书表填写】`);
  for (const f of CUSTOMER_MASTER_FIELDS) {
    console.log(`  ${f} — 来自 data/customer-master.csv，按注册号自动补全`);
  }
  console.log("");
}

// ─── 校验逻辑 ──────────────────────────────────────────────

/**
 * 校验飞书字段 schema
 * @param {string[]} fieldNames 飞书实际字段名列表
 * @param {"sync"|"prepare"} mode 模式：sync 不要求汇报期次，prepare 要求
 * @returns {boolean} 校验是否通过
 */
export function validateFields(fieldNames, mode = "sync") {
  const required = mode === "prepare" ? REQUIRED_FIELDS_PREPARE : REQUIRED_FIELDS_SYNC;
  const allExpected = [...REQUIRED_FIELDS_PREPARE, ...OPTIONAL_FIELDS];
  const missingRequired = required.filter((f) => !fieldNames.includes(f));
  const missingOptional = allExpected.filter((f) => !fieldNames.includes(f) && !required.includes(f));

  if (missingOptional.length > 0) {
    console.warn(`提示：以下可选字段未在飞书表格中找到（不影响同步）：${missingOptional.join("、")}`);
  }

  if (missingRequired.length > 0) {
    console.error(`错误：以下必填字段缺失，请在飞书多维表格中添加：`);
    for (const f of missingRequired) console.error(`  - ${f}`);
    printFieldChecklist();
    return false;
  }

  return true;
}
