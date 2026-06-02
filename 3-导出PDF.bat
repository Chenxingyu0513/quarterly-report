@echo off
cd /d "%~dp0"
echo.
echo Exporting PDF...
echo Make sure the dev server is running (npm run dev) before running this.
call npm run pdf
if errorlevel 1 (
    echo.
    echo PDF export failed. Please check the error messages above.
    pause
    exit /b 1
)
echo.
echo PDF export completed.
pause
exit /b 0
