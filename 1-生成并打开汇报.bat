@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "" wscript.exe "%~dp0scripts\desktop\launch-workstation.vbs"
exit /b 0
