# scripts/archive

历史一次性脚本，不参与运行时链路。

## export-customers-oracle.mjs

从 Oracle 导出客户基础信息到 `data/customer-master.csv`。

- 需要公司内网环境
- 需要 `oracledb` npm 包（未列入 package.json dependencies）
- 导出的 CSV 已存在于 `data/customer-master.csv`，后续流程不再依赖此脚本
