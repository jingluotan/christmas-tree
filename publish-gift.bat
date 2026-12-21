@echo off
rem Drop an exported "Everlight gift.zip" (or its folder) on this file to publish it as a link.
rem Without a dropped file it asks for one. If Cloudflare is not logged in yet, a browser login opens first.
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul || set "NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%NODE%" if not "%NODE%"=="node" (
  echo Node.js was not found. See docs\publish.md.
  pause & exit /b 1
)
set "GIFT=%~1"
if "%GIFT%"=="" set /p "GIFT=Drag the gift ZIP here and press Enter: "
set "GIFT=%GIFT:"=%"
set /p "LABEL=Customer label (optional, Enter to skip): "
if "%LABEL%"=="" (
  "%NODE%" scripts\publish-gift.mjs "%GIFT%"
) else (
  "%NODE%" scripts\publish-gift.mjs "%GIFT%" --label "%LABEL%"
)
pause
