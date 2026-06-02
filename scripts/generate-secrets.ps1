# 生成新的安全密钥（Windows PowerShell 版本）
# 用于 Railway 部署前重新生成暴露的密钥

Write-Host "=== 生成新的安全密钥 ===" -ForegroundColor Cyan
Write-Host ""

# 生成 WORKSTATION_PASSWORD（24 字符随机密码）
$WORKSTATION_PASSWORD = -join ((65..90) + (97..122) + (48..57) + (33,35,36,37,38,42,43,45,61,63,64,94,95,126) | Get-Random -Count 24 | ForEach-Object {[char]$_})
Write-Host "WORKSTATION_PASSWORD=$WORKSTATION_PASSWORD" -ForegroundColor Green

# 生成 AUTH_SECRET（64 字符十六进制）
$AUTH_SECRET = -join ((48..57) + (97..102) | Get-Random -Count 64 | ForEach-Object {[char]$_})
Write-Host "AUTH_SECRET=$AUTH_SECRET" -ForegroundColor Green

Write-Host ""
Write-Host "=== 使用说明 ===" -ForegroundColor Yellow
Write-Host "1. 复制上述密钥到 Railway 环境变量"
Write-Host "2. 不要将这些密钥提交到代码仓库"
Write-Host "3. 妥善保管这些密钥"
Write-Host ""
Write-Host "=== 验证 ===" -ForegroundColor Yellow
Write-Host "WORKSTATION_PASSWORD 长度: $($WORKSTATION_PASSWORD.Length) 字符"
Write-Host "AUTH_SECRET 长度: $($AUTH_SECRET.Length) 字符"
