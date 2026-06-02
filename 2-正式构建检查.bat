@echo off
cd /d "%~dp0"
echo.
echo Building production version...
call npm run build
if errorlevel 1 (
    echo.
    echo Build failed. Please check the error messages above.
    pause
    exit /b 1
)
echo.
echo Build succeeded.
pause
exit /b 0
