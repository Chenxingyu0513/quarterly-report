@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 更新客户基础数据

echo.
echo ===== 更新 Oracle 客户基础数据 =====
echo 此操作需要连接公司内网。
echo 更新成功前，现有 data\customer-master.csv 不会被覆盖。
echo.

call npm run sync:customers
if errorlevel 1 (
    echo.
    echo 更新失败。现有客户基础数据保持不变。
    pause
    exit /b 1
)

echo.
echo 更新成功。结果已保存到 data\customer-master.csv。
pause
exit /b 0
