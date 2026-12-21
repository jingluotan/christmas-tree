@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  if not exist node_modules call npm ci
  node node_modules\vite\bin\vite.js --open
) else (
  "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" node_modules\vite\bin\vite.js --open
)
pause
