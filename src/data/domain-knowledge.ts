/**
 * 领域知识库 — 供水企业抄表质控相关术语与业务背景
 *
 * 原则：
 * 1. 案例事实优先，知识只用于解释、归类和规范表达。
 * 2. 未经业务确认的规则必须显式标记，不得作为既定流程输出。
 * 3. 合规估数是正常业务手段；原因不实、依据不足或长期重复估数才是质控风险。
 * 4. 防险表安装、验收和计量技术结论属于计量部门，不得转嫁给客服区或质控部门。
 */

export type KnowledgeRiskLevel = "low" | "medium" | "high";
export type MethodStatus = "confirmed" | "pending-confirmation";

// ── 部门与业务背景 ──────────────────────────────────────────────

export const departmentContext = {
  department: "营业客服部质控",
  role:
    "负责抄表数据审签复核、疑似问题现场复核、问题案例记录跟进、抄表业务培训和跨部门协同",
  reportSubject: "客服区抄表员的日常抄收质量问题",
  responsibilityBoundary: {
    meteringDepartment:
      "负责防险表安装、设备验收、计量技术判断及相应设备处理",
    customerServiceArea:
      "负责抄收状态核对、异常发现、事实记录、发现跨部门问题后协调转办并跟踪反馈",
    qualityControl:
      "负责从案例中识别抄收质量风险、核实证据、形成汇报并推动跨部门协同，不承担安装验收",
  },
  duties: [
    "在营业系统复核抄表员上传的水表照片、指数、进账类型和用水状态",
    "对翻拍、水量异常、不解码、无照片、照片与指数不符等疑似问题安排复核",
    "将复核确认的问题录入飞书或后台系统进行跟踪，推动问题闭环",
    "开展抄表规范培训与业务指导，沉淀典型案例和判断口径",
    "发现跨部门问题（如防险表安装验收）时记录事实并协调处理，不替代计量部门作出技术结论",
  ],
  reviewWorkflow: [
    "查看营业系统中的照片、指数、进账类型和用水状态",
    "依据质控项目进行系统初筛，识别需要进一步核查的异常",
    "按照已确认的质控方式复核；方式待确认的项目不得擅自形成固定流程",
    "按标准质控结果记录问题，并保留案例事实和现场证据",
    "跟踪处理情况，将案例用于后续培训和流程优化",
  ],
  meterReaderDuties: [
    "按照抄表周期和任务路线到现场读取水表",
    "核对表身号、表盘状态、锁封及周边管线情况",
    "拍摄能够反映水表指数和现场状态的照片",
    "准确录入指数、用水状态、估数原因和异常备注",
    "发现漏水、水表故障、异常水量或无法抄见等情况时按要求备注、报修或上报",
  ],
  meterReadingWorkflow: [
    "根据系统任务确定抄表路线并准备工具",
    "到达现场后找到水表位置，必要时清理表盘或合理处理遮挡",
    "读取指数并检查水表及周边管线状态",
    "拍摄真实、清晰、可识别指数的现场照片",
    "录入指数、用水状态、估数原因或异常备注并上传照片",
    "远传或智能表数据异常时按要求核实，避免直接使用可疑数据",
    "对无法抄见、估数、0水量、换表及异常水量情况按规则留痕",
  ],

  // 兼容既有调用。
  get meterReaderWorkflow() {
    return this.meterReadingWorkflow;
  },
  get qcWorkflow() {
    return this.reviewWorkflow;
  },
};

// ── 术语表 ────────────────────────────────────────────────────────

export const glossary: Record<string, string> = {
  进账: "将水表指数、用水状态等信息录入营业系统并形成当期账务数据的业务环节，照片通常作为复核依据",
  水表指数: "水表表盘显示的累计用水量读数，项目中通常以吨为单位",
  抄录: "抄表员读取并记录用户水表指数的行为",
  估数:
    "无法直接取得可靠现场指数时，依据已确认原因和历史用水规则估算当期水量的业务处理；估数本身不等同于违规",
  随意估数: "估数原因不真实、缺少合理依据，或未按规则测算水量的质控问题",
  错抄: "读取或录入水表指数错误，导致系统进账与现场实际不一致",
  误读: "对水表表盘读数理解或判断错误，属于错抄的一种表现",
  翻拍: "未使用本次现场拍摄的真实照片，而是拍摄旧照片、屏幕或其他图像后上传",
  压车: "车辆占压表井，导致井盖无法正常打开或水表无法抄见的现场情况",
  压井: "车辆、杂物或临时堆物占压表井，属于可能需要估数或后续复核的原因",
  防险表:
    "用于消防或风险监测等特定场景的水表；安装、验收和计量技术判断由计量部门负责，客服区与质控侧仅核对抄收状态、记录异常并按需跟踪反馈",
  远传水表: "具备远程传输能力的水表；传输数据异常时需按业务要求核实现场指数和设备状态",
  智能表: "具备远传或智能采集能力的水表，质控关注传输、故障状态及现场指数一致性",
  IC卡表: "通过IC卡进行购水或数据管理的水表，巡检时需核对机械指数和现场状态",
  解码: "对远传或智能表的传输数据、设备状态和现场指数进行核实校准的业务操作",
  不解码: "远传数据出现异常后未按要求核实，直接采用可能有误的数据",
  不上传: "远传水表数据未正常传输至平台的状态，需要结合设备和现场情况处理",
  表停: "水表停止转动，可能由故障、老化、无过水等原因造成，需要结合现场判断",
  盘破: "水表表盘破裂或损坏，影响指数读取",
  盘污: "水表表盘污损，影响指数辨认，应优先清理；确实无法读取时再按规则处理",
  表歪: "水表安装位置偏移或姿态异常，可能影响抄见或计量判断",
  表倒: "水表安装方向或表体姿态异常，需要核查计量和现场状态",
  表自转: "无正常用水情况下水表仍转动，可能与故障、压力或漏水有关",
  落表: "将水表从营业系统的正常抄收管理中撤销或注销，具体原因需结合业务记录判断",
  大表低流量: "大口径水表长期处于低流量状态，可能涉及不过水、计量灵敏度或选型匹配问题",
  开账: "在营业系统中建立或恢复水表计费关系，开始按业务规则形成账务",
  未开账:
    "水表尚未进入正常计费状态；是否构成问题应结合安装、验收、启用时间和业务记录判断",
  有表未验: "现场存在水表但尚未完成验收或未纳入正常抄表管理的状态，不等同于未开账",
  防险开账: "防险表转为开账状态，需结合现场用途和管理要求核实",
  防险不开账: "防险表不参与正常计费的状态，但仍可能需要按管理要求巡检",
  找不到表: "依据现有档案和现场条件无法定位水表，可能涉及位置不清、掩埋、移位或档案不符",
  未见表: "本次现场未能看到并读取水表，不能直接等同于水表不存在",
  用户自报指数:
    "由用户提供水表指数的业务信息来源；是否可以采用、是否需要估数或现场复核，应按具体业务规则判断",
  用户代缴水费:
    "用户代他人缴费的收费行为，不应被直接定义为估数原因；如原始配置确有此项，应保留待业务确认标记",
  口径: "水表连接管道的公称直径，常用DN表示；不能仅凭口径推断实际用水量",
  特业水表: "用于特定行业或特殊用水性质的水表，执行相应收费标准",
  小价水表: "执行相对较低水价标准的水表，具体适用范围以业务政策为准",
  截门: "水表前后的阀门，用于控制水流",
  换表: "因故障、到期轮换或其他业务原因更换水表",
  缩径: "调整管道或计量口径以匹配实际用水工况，需按相关流程实施",
  私自改管: "未经批准改变计量管线或连接方式，可能影响计量和用水合规性",
  合规性排查: "核查水表安装、管线连接、用水性质和收费标准等是否符合业务要求",
  用水性质: "用户实际用水类别及对应收费标准",
  内审: "营业系统内部对抄表、计费等数据进行自动或人工审核的流程",
  营业系统: "涵盖抄表、计费、收费、账务和审签等业务的管理系统",
  客服区: "按区域划分的营业服务管理片区",
};

// ── 质控项目设置 ──────────────────────────────────────────────────

export interface QualityControlProjectDefinition {
  category: string;
  meterManagementType: string;
  definition: string;
  methods: string[];
  methodStatus: MethodStatus;
  results: string[];
}

const confirmed = (
  category: string,
  meterManagementType: string,
  definition: string,
  methods: string[],
  results: string[],
): QualityControlProjectDefinition => ({
  category,
  meterManagementType,
  definition,
  methods,
  methodStatus: "confirmed",
  results,
});

const pending = (
  meterManagementType: string,
  definition: string,
  results: string[],
): QualityControlProjectDefinition => ({
  category: "抄表质控",
  meterManagementType,
  definition,
  methods: [],
  methodStatus: "pending-confirmation",
  results,
});

export const qualityControlProjects: Record<string, QualityControlProjectDefinition> = {
  档案信息核对: confirmed(
    "抄表质控",
    "贸易结算总表、户表、公建表",
    "核对用户名称、电话、合同、装表位置、水表型号、口径、表身号和锁封状态等档案信息",
    ["现场核查"],
    ["档案信息与现场不符"],
  ),
  抄表照片识别: confirmed(
    "抄表质控",
    "贸易结算总表、户表、公建表",
    "评估上传照片的真实性、清晰度及其与指数、进账类型的一致性",
    ["系统审核"],
    ["无法确认指数", "无水表照片", "照片与进账类型不符", "照片与水表指数不符", "翻拍"],
  ),
  水量波动原因核查: confirmed(
    "抄表质控",
    "贸易结算总表、公建表",
    "结合历史数据和现场情况核查水量突增、突降或长期异常的原因",
    ["现场核查"],
    ["水表故障", "抄表错", "用水户停产或增产", "抄表周期", "周期用水户（学校、绿化、供热）", "疑似违章"],
  ),
  估数开账核查: pending(
    "贸易结算总表、公建表",
    "核查估数原因真实性、类别准确性和估算水量依据",
    ["随意估数", "估数类别不准确", "随意估算水量", "疑似违章"],
  ),
  "0水量核查": pending(
    "贸易结算总表、公建表",
    "核查当期0水量是否与用户、设备和现场状态相符",
    ["表停", "转接水", "开防险", "疑似违章"],
  ),
  手工抄表核查: pending(
    "贸易结算总表、公建表",
    "核查手工读取和录入是否符合现场指数及业务要求",
    ["未按表数开账"],
  ),
  换表核查: pending(
    "贸易结算总表、公建表",
    "核查换表原因、旧表和新表指数以及系统记录是否与现场一致",
    ["现场换表原因不符", "疑似违章"],
  ),
  机械表0水量核查: confirmed(
    "抄表质控",
    "户表",
    "核查机械表无水量情况及抄表状态准确性",
    ["现场核查"],
    ["抄表状态不准确"],
  ),
  机械表异常水量核查: pending(
    "户表",
    "核查机械表小水量、长期等水量等异常情况",
    ["未按现场水表指数开账"],
  ),
  IC卡表巡检准确性核查: pending(
    "户表",
    "核查IC卡表巡检记录与现场机械指数是否一致",
    ["机械指数与现场不符"],
  ),
  智能表核查: pending(
    "户表",
    "核查智能表传输准确性、故障状态和现场指数",
    ["未按现场水表指数开账"],
  ),
  催缴痕迹: confirmed(
    "收费账务质控",
    "贸易结算总表、户表、公建表",
    "核查催缴记录、时点和处理结果",
    ["系统审核", "现场核查"],
    ["催缴不及时"],
  ),
  用水性质: confirmed(
    "收费账务质控",
    "贸易结算总表、户表、公建表",
    "核查实际用水性质与档案及收费标准是否一致",
    ["现场核查"],
    ["用水性质不符"],
  ),
  账务工单: confirmed(
    "收费账务质控",
    "贸易结算总表、户表、公建表",
    "核查收费账务工单的处理原因和结果",
    ["现场核查"],
    ["原因不符"],
  ),
};

// ── 质控结果与风险标签 ────────────────────────────────────────────

export interface QualityControlResultDefinition {
  relatedProjects: string[];
  description: string;
  riskLevel?: KnowledgeRiskLevel;
  aliases?: string[];
}

const result = (
  relatedProjects: string[],
  description: string,
  riskLevel?: KnowledgeRiskLevel,
  aliases?: string[],
): QualityControlResultDefinition => ({ relatedProjects, description, riskLevel, aliases });

export const qualityControlResultDefinitions: Record<string, QualityControlResultDefinition> = {
  档案信息与现场不符: result(["档案信息核对"], "档案中的客户、水表或装表信息与现场实际不一致", "medium", ["档案不符"]),
  无法确认指数: result(["抄表照片识别"], "照片模糊、角度不当或表盘不完整，无法可靠识别指数", "medium"),
  无水表照片: result(["抄表照片识别"], "进账缺少可用于核实指数和现场状态的水表照片", "medium", ["无照片"]),
  照片与进账类型不符: result(["抄表照片识别"], "照片反映的现场状态与系统进账类型不一致", "high"),
  照片与水表指数不符: result(["抄表照片识别"], "照片中的表盘指数与系统进账指数不一致", "high", ["照片指数不符"]),
  翻拍: result(["抄表照片识别"], "上传照片并非本次真实现场拍摄，无法作为可靠复核证据", "high"),
  水表故障: result(["水量波动原因核查", "0水量核查", "机械表0水量核查"], "现场发现水表停坏、自转、倒装、盘破或其他计量故障", "medium"),
  抄表错: result(["水量波动原因核查", "手工抄表核查"], "读取或录入指数错误，导致进账数据与现场不一致", "high", ["错抄", "误读"]),
  用水户停产或增产: result(["水量波动原因核查"], "水量变化可能由用户生产经营状态变化引起，需结合事实判断", "low"),
  抄表周期: result(["水量波动原因核查"], "水量变化与抄表周期长短或日期变化有关", "low"),
  "周期用水户（学校、绿化、供热）": result(["水量波动原因核查"], "水量变化符合学校、绿化、供热等周期性用水特征", "low", ["周期用水"]),
  疑似违章: result(
    ["水量波动原因核查", "估数开账核查", "0水量核查", "换表核查", "用水性质"],
    "现场存在绕表、私接、私改管线或用水性质异常等疑点，尚需进一步核实",
    "high",
    ["违章疑点"],
  ),
  随意估数: result(["估数开账核查"], "估数缺少真实原因、合理依据或必要复核", "high"),
  估数类别不准确: result(["估数开账核查"], "选择的估数原因或类别与实际情况不一致", "medium"),
  随意估算水量: result(["估数开账核查"], "估算水量未依据已确认规则、历史数据或复核结果", "high"),
  表停: result(["0水量核查", "机械表0水量核查"], "水表停止转动，需进一步区分设备故障、无过水等原因", "medium"),
  转接水: result(["0水量核查", "用水性质"], "现场可能由其他水表或管线供水，导致本表水量异常", "high"),
  开防险: result(["0水量核查"], "防险表进入开账或使用状态，需结合具体管理要求核实", "medium"),
  未按表数开账: result(["手工抄表核查"], "未按照现场可靠表盘指数形成进账", "high", ["未按指数开账"]),
  现场换表原因不符: result(["换表核查"], "系统记录的换表原因与现场表况或处理事实不一致", "high"),
  抄表状态不准确: result(["机械表0水量核查"], "系统记录的正常、估数、未见表等状态与现场不一致", "medium"),
  未按现场水表指数开账: result(
    ["机械表异常水量核查", "智能表核查", "手工抄表核查"],
    "系统进账未采用经现场核实的实际指数",
    "high",
    ["未按现场指数开账"],
  ),
  机械指数与现场不符: result(["IC卡表巡检准确性核查"], "巡检或系统记录的机械指数与现场不一致", "high"),
  催缴不及时: result(["催缴痕迹"], "催缴记录、时点或动作不符合现有管理要求", "medium"),
  用水性质不符: result(["用水性质", "档案信息核对"], "实际用水性质与档案或收费标准不一致", "high"),
  原因不符: result(["账务工单"], "工单或处理记录中的原因说明与实际情况不一致", "medium", ["账务工单原因不符"]),
};

export const riskTags = Object.entries(qualityControlResultDefinitions)
  .filter(([, definition]) => definition.riskLevel)
  .map(([name, definition]) => ({
    name,
    aliases: definition.aliases ?? [],
    riskLevel: definition.riskLevel as KnowledgeRiskLevel,
    relatedProjects: definition.relatedProjects,
  }));

export const highRiskTags = riskTags
  .filter((tag) => tag.riskLevel === "high")
  .map((tag) => tag.name);

// ── 问题类型与用水状态 ────────────────────────────────────────────

export const problemTypeDefinitions: Record<
  string,
  { label: string; description: string; typicalBehavior: string }
> = {
  翻拍: {
    label: "翻拍",
    description: "上传的照片不是本次真实现场拍摄，影响复核证据可信度",
    typicalBehavior: "翻拍旧照片或屏幕图片、照片内容与本次现场不一致",
  },
  水量异常不解码: {
    label: "水量异常不解码",
    description: "远传数据异常后未按要求核实现场指数和设备状态",
    typicalBehavior: "水量突变或不上传后直接采用远传数据、未开展必要核实",
  },
  长期不开账: {
    label: "长期不开账",
    description: "水表长期未进入正常计费状态，且未被及时识别或跟进",
    typicalBehavior: "安装或验收后长期未开账、已有用水但账务状态未衔接",
  },
  有表未验: {
    label: "有表未验",
    description: "现场已有水表但尚未完成验收或未纳入正常抄表管理",
    typicalBehavior: "水表存在但验收状态长期未完成、现场与系统状态未衔接",
  },
  随意估数: {
    label: "随意估数",
    description: "估数原因、类别或水量依据不符合现有规则",
    typicalBehavior: "未核实真实原因、无合理测算依据、长期重复估数后未复核",
  },
  "错抄/误读": {
    label: "错抄/误读",
    description: "读取或录入水表指数时发生错误",
    typicalBehavior: "多看或少看数字、照片指数与进账不一致、复核后退回改正",
  },
  合规性排查: {
    label: "合规性排查",
    description: "水表安装、管线连接、用水性质或收费标准存在合规疑点",
    typicalBehavior: "私自改管、不同用水性质混用、疑似绕表或收费标准不符",
  },
  其他: {
    label: "其他",
    description: "暂不能归入既有标准分类的抄收质量问题",
    typicalBehavior: "防险表、盘破、大表低流量或其他特殊表况问题",
  },
};

export const waterUseStatusCategories: Record<string, string> = {
  正常: "可以取得可靠水表指数并按规则计算当期水量",
  估数: "无法直接取得可靠指数时，依据真实原因和已确认规则估算水量",
  正常未用水: "水表和用户状态正常，但本抄表周期未产生用水量",
  未见表: "本次现场未能看到并读取水表，通常无法取得现场指数",
};

export const waterUseStatusDescriptions: Record<string, string[]> = {
  正常: ["正常", "转周", "换表", "换表首次开账", "例修", "增加抄表", "流量计录入", "防险开账"],
  估数: ["污泥", "换表估数开账", "井塌埋表", "暂估", "盘污", "压井", "表歪", "埋井", "停坏", "表倒", "表自转", "用户自报指数", "用户代缴水费", "装修压物"],
  正常未用水: ["正常不用", "找齐水量", "新装未开", "拆迁待撤", "无指不开", "未挂表", "防险不开账", "空房"],
  未见表: ["锁门", "找不到表", "欠费落表", "暂时落表", "拒进", "无表"],
};

export const estimationReasonDefinitions: Record<
  string,
  { description: string; status: MethodStatus; note?: string }
> = {
  污泥: { description: "表井内污泥遮挡水表，清理后仍无法可靠抄见时可按规则处理", status: "confirmed" },
  换表估数开账: { description: "换表过程或资料衔接期间暂时无法取得完整指数", status: "confirmed" },
  井塌埋表: { description: "表井塌陷导致水表被掩埋，无法抄见", status: "confirmed" },
  暂估: { description: "本周期因特定原因暂时无法取得可靠指数", status: "confirmed" },
  盘污: { description: "表盘污损且清理后仍无法可靠辨认指数", status: "confirmed" },
  压井: { description: "车辆、杂物或临时堆物占压表井，无法抄见", status: "confirmed" },
  表歪: { description: "安装姿态异常导致无法正常抄见", status: "confirmed" },
  埋井: { description: "表井被覆盖或掩埋，无法抄见", status: "confirmed" },
  停坏: { description: "水表停止或损坏，无法取得可靠计量结果", status: "confirmed" },
  表倒: { description: "水表安装方向或姿态异常，无法正常判断指数", status: "confirmed" },
  表自转: { description: "水表异常自转，需要结合现场情况核实后处理", status: "confirmed" },
  用户自报指数: {
    description: "由用户提供指数作为业务信息来源",
    status: "pending-confirmation",
    note: "是否可作为估数原因及采用条件需业务确认",
  },
  用户代缴水费: {
    description: "用户代他人缴纳水费的收费行为",
    status: "pending-confirmation",
    note: "与估数的业务关系需确认，AI 不得自行推断",
  },
  装修压物: { description: "装修材料或设施占压水表位置，无法抄见", status: "confirmed" },
};

export const estimationRules = [
  { id: "recent-three-period-average", rule: "前三个抄表周期的平均水量", status: "confirmed" as const },
  { id: "same-period-last-year", rule: "去年同期水量", status: "confirmed" as const },
];

export const waterVolumeStatusDefinitions: Record<
  string,
  { label: string; description: string }
> = {
  "涉及，已量化": {
    label: "已量化",
    description: "案例涉及水量影响，且已有具体影响水量",
  },
  "涉及，暂无法量化": {
    label: "暂无法量化",
    description: "案例可能涉及水量影响，但现有证据不足以计算具体水量",
  },
  "不涉及水量影响": {
    label: "不涉及水量",
    description: "案例主要涉及合规、操作规范或流程留痕，未发现直接水量影响",
  },
};

// ── 措辞指南 ──────────────────────────────────────────────────────

export const toneGuidelines = {
  subject: "抄表员",
  forbidden: ["立即", "严禁", "扣罚", "停水整改", "限期处理", "48小时内", "自动报警", "追缴差价", "必须"],
  recommended: [
    "建议进一步完善……",
    "推动相关部门协同……",
    "结合实际逐步优化……",
    "持续跟踪并完善……",
    "探索建立长效机制……",
    "形成常态化管理机制……",
    "提升问题发现和闭环处置能力……",
  ],
  sentenceChecks: [
    "每句话只表达一个主要动作，并只选用一条委婉措辞",
    "建议通常放在句首，不与推动、明确、逐步等动词连续堆叠",
    "推动后应写明具体事项或协同对象",
    "明确后应接标准、职责或要求",
    "输出前检查主语、谓语和宾语是否完整",
    "删除重复修饰词，确保句子可以自然朗读",
  ],
};

// ── 为 DeepSeek prompt 生成领域知识文本 ────────────────────────────

export function buildDomainContextForPrompt(): string {
  const lines: string[] = [
    "## 背景说明",
    `本次汇报的主题是${departmentContext.reportSubject}。${departmentContext.department}的职能是${departmentContext.role}。案例中的问题主体应依据事实确定，不得将抄表员的作业问题归咎于质控部门。防险表安装、验收和计量技术结论属于计量部门，客服区与质控侧承担异常发现、事实记录、按需跨部门协调并跟踪反馈。`,
    "",
    "## 质控部门职责",
    ...departmentContext.duties.map((item) => `- ${item}`),
    "",
    "## 质控复核流程",
    ...departmentContext.reviewWorkflow.map((item, index) => `${index + 1}. ${item}`),
    "",
    "## 抄表员职责与流程",
    ...departmentContext.meterReaderDuties.map((item) => `- ${item}`),
    ...departmentContext.meterReadingWorkflow.map((item, index) => `${index + 1}. ${item}`),
    "",
    "## 质控项目",
  ];

  Object.entries(qualityControlProjects).forEach(([name, definition]) => {
    const methodText = definition.methodStatus === "confirmed"
      ? definition.methods.join("、")
      : "待业务确认，不得作为既定流程";
    lines.push(
      `- ${name}：${definition.definition}；适用水表：${definition.meterManagementType}；质控方式：${methodText}；常见结果：${definition.results.join("、")}`,
    );
  });

  lines.push("", "## 用水状态");
  Object.entries(waterUseStatusCategories).forEach(([name, description]) => {
    lines.push(`- ${name}：${description}；常见描述：${waterUseStatusDescriptions[name].join("、")}`);
  });

  lines.push(
    "",
    "## 估数判断原则",
    "- 估数是无法取得可靠现场指数时的业务处理方式，不得将所有估数直接定性为违规。",
    "- 只有原因不实、类别不准确、缺少测算依据、长期重复后不复核等情况，才可归纳为估数质控问题。",
    `- 已确认的估算参考：${estimationRules.map((item) => item.rule).join("；")}。`,
    "- 标记为待业务确认的估数原因，不得由 AI 自行补充适用条件或形成确定结论。",
    "",
    "## 专业术语",
  );
  Object.entries(glossary).forEach(([term, description]) => lines.push(`- ${term}：${description}`));

  lines.push("", "## 问题类型");
  Object.entries(problemTypeDefinitions).forEach(([name, definition]) => {
    lines.push(`- ${name}：${definition.description}。典型表现：${definition.typicalBehavior}`);
  });

  lines.push("", "## 质控结果与风险");
  Object.entries(qualityControlResultDefinitions).forEach(([name, definition]) => {
    lines.push(
      `- ${name}：${definition.description}；关联项目：${definition.relatedProjects.join("、")}；风险等级：${definition.riskLevel ?? "未设置"}`,
    );
  });

  return lines.join("\n");
}
