# 客服区抄收质量工作汇报

这是一个面向内部季度复盘的本地工作站，负责完成以下闭环：

- 从飞书同步案例数据
- 在工作台中筛选本期纳入案例
- 生成并确认第五章、第六章 AI 草稿
- 预览演示稿
- 发布为只读归档页面
- 固化 PDF、图片快照和发布元数据

当前项目已经不是单纯的命令行脚本集合，默认入口是个人抄表质控工作平台，而不是 `prepare-report` 一类交互式终端流程。

- `/`：个人质控工作总览
- `/case-management`：案例管理
- `/report-workbench`：季度汇报生成
- `/special-work`：本机专项照片目录索引
- `/reports`：已发布汇报归档

案例数量不固定。每次飞书同步会按“是否纳入本期汇报”等字段生成当前案例集，并全量镜像到 PostgreSQL；历史数量只属于对应发布快照。

发布成功后可在工作台或归档页导出 `抄表质控汇报-期次-离线版.zip`。将 ZIP 完整解压到其他电脑后，使用 Chrome 或 Edge 双击 `index.html` 即可演示；`report.pdf` 是兼容性备用文件。

## 主要入口

- 工作台：`/`
- AI 确认页：`/ai-review`
- 演示预览：`/presentation`
- 归档首页：`/reports`
- 已发布汇报：`/reports/[slug]`

## 快速开始

日常使用直接双击：

```text
1-生成并打开汇报.bat
```

系统会在后台运行并自动打开 `http://127.0.0.1:3000`。使用结束后双击 `5-关闭工作台.bat`。

首次安装或开发调试时使用：

```bash
npm install
npm run dev
```

浏览器打开 [http://127.0.0.1:3000](http://127.0.0.1:3000)。

如果启用了登录保护，请使用 `.env` 中配置的 `WORKSTATION_PASSWORD` 登录工作台。

## 推荐使用方式

日常操作请走工作台主流程：

1. 数据准备
2. 案例选择
3. AI 初稿生成
4. AI 内容确认
5. 发布汇报

发布后的成果从 `/reports` 查看和管理；已发布页面只读，不再直接依赖运行时草稿数据。

## 环境变量

### 必填

```env
WORKSTATION_PASSWORD=your-password
AUTH_SECRET=your-auth-secret
PUBLISH_BASE_URL=http://127.0.0.1:3000
```

### 按需

```env
FEISHU_APP_ID=your_app_id
FEISHU_APP_SECRET=your_app_secret
FEISHU_APP_TOKEN=your_bitable_app_token
FEISHU_TABLE_ID=your_table_id
DEEPSEEK_API_KEY=your_deepseek_api_key
ORACLE_USER=your_oracle_user
ORACLE_PASSWORD=your_oracle_password
ORACLE_DSN=your_oracle_dsn
```

说明：

- 飞书变量用于案例同步
- DeepSeek 变量用于 AI 草稿生成
- Oracle 变量只在公司内网导出客户基础信息时需要

更完整的部署要求见 [DEPLOY.md](DEPLOY.md)。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动开发服务 |
| `npm run build` | 生产构建 |
| `npm run start` | 启动生产服务 |
| `npm run sync` | 从飞书全量同步案例数据 |
| `npm run sync:customers` | 公司内网从 Oracle 安全更新客户主数据 |
| `npm run check:customers` | 校验本地客户主数据结构和记录数 |
| `npm run check:feishu-schema` | 校验飞书字段结构 |
| `npm run check:images` | 回归检查图片加载 |
| `npm run pdf` | 生成 PDF |
| `npm run screenshot` | 生成验收截图 |

## 验收基线

当前建议的基础验收命令：

```bash
npm run lint
npm run build
```

如需继续验证发布产物链路，再补：

```bash
npm run check:images
npm run pdf
```

## 文档分工

- [使用说明.md](使用说明.md)：给日常使用者看的操作说明
- [DEPLOY.md](DEPLOY.md)：给部署和运维看的说明
- [DESIGN_SPEC.md](DESIGN_SPEC.md)：界面、演示稿、归档页的设计与验收规范
- [docs/setup/feishu-sync.md](docs/setup/feishu-sync.md)：飞书字段、客户基础信息和同步前置配置
- [docs/changes/2026-06-07-workstation-redesign.md](docs/changes/2026-06-07-workstation-redesign.md)：本次工作台改造报告

## 当前定位

这个仓库的核心不是“生成一份 PPT”，而是维护一个可持续使用的内部汇报工作站：

- 工作台负责准备、确认和发布
- 已发布页负责归档、查阅、分享和复盘
- 发布快照负责冻结季度版本，避免后续草稿改动影响历史汇报
