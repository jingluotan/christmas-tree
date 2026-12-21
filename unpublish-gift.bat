@echo off
rem Lists published gifts and removes the one you name (gift id or link). Type "expired" to remove all expired gifts.
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul || set "NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%NODE%" scripts\unpublish-gift.mjs --list
set "GIFT=%~1"
if "%GIFT%"=="" set /p "GIFT=Gift id or link to remove (or expired): "
if /i "%GIFT%"=="expired" ( "%NODE%" scripts\unpublish-gift.mjs --expired ) else ( "%NODE%" scripts\unpublish-gift.mjs "%GIFT%" )
pause
