#!/bin/bash

# 生成新的安全密钥
# 用于 Railway 部署前重新生成暴露的密钥

echo "=== 生成新的安全密钥 ==="
echo ""

# 生成 WORKSTATION_PASSWORD（24 字符随机密码）
WORKSTATION_PASSWORD=$(openssl rand -base64 24)
echo "WORKSTATION_PASSWORD=$WORKSTATION_PASSWORD"

# 生成 AUTH_SECRET（64 字符十六进制）
AUTH_SECRET=$(openssl rand -hex 32)
echo "AUTH_SECRET=$AUTH_SECRET"

echo ""
echo "=== 使用说明 ==="
echo "1. 复制上述密钥到 Railway 环境变量"
echo "2. 不要将这些密钥提交到代码仓库"
echo "3. 妥善保管这些密钥"
echo ""
echo "=== 验证命令 ==="
echo "# 验证 WORKSTATION_PASSWORD 长度"
echo "echo -n '$WORKSTATION_PASSWORD' | wc -c"
echo ""
echo "# 验证 AUTH_SECRET 长度"
echo "echo -n '$AUTH_SECRET' | wc -c"
