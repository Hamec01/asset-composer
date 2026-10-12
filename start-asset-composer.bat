@echo off
rem Starts the Asset Composer dev server with the latest code and opens it in the browser.
chcp 65001 >nul
cd /d "%~dp0artifacts\asset-composer"

rem Stop any old dev server left on this port (otherwise Vite picks another port).
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":5173 .*LISTENING"') do taskkill /f /pid %%p >nul 2>&1

if not exist node_modules (
  echo Installing dependencies...
  call pnpm install || goto :error
)

rem Open the browser a few seconds after the server starts.
start "" cmd /c "timeout /t 4 >nul & start http://localhost:5173/"

echo Asset Composer: http://localhost:5173/  (close this window to stop)
call pnpm exec vite --config vite.config.ts --port 5173 --strictPort
goto :eof

:error
echo Failed to start. Make sure Node.js and pnpm are installed.
pause
