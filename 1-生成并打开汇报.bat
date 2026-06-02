@echo off
cd /d "%~dp0"

echo.
echo ===== Open report workstation =====

rem Check if port 3000 already has a service
netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>&1
if %errorlevel% equ 0 (
    echo Service already running on port 3000.
    start "" "http://127.0.0.1:3000/"
    goto done
)

rem No service found, start dev server in a minimized window.
rem The minimized window is only the local server, not the report preview.
echo Starting dev server in a minimized window...
start /min "Dev Server - keep open" cmd /k "cd /d ""%~dp0"" && npm run dev"

rem Wait for service to become available (max 30 seconds)
echo Waiting for service to start...
set /a attempts=0
:wait_loop
if %attempts% geq 30 goto timeout
timeout /t 1 /nobreak >nul
set /a attempts+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri http://127.0.0.1:3000/ -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -lt 400) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel% equ 0 (
    echo Service is ready.
    start "" "http://127.0.0.1:3000/"
    goto done
)
goto wait_loop

:timeout
echo.
echo ERROR: Dev server did not start within 30 seconds.
echo Please check the minimized "Dev Server - keep open" window for error messages.
goto fail

:done
echo.
echo Report workstation opened in browser.
echo The minimized "Dev Server - keep open" window is only the local server.
echo Keep it open while viewing the browser page.
exit /b 0

:fail
echo.
echo Operation failed. Please check the error messages above.
pause
exit /b 1
