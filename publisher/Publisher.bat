@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "RUNTIME=node-v22.24.0-win-x64"
set "ARCHIVE=%RUNTIME%.zip"
set "DIGEST=4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366"
if exist "%RUNTIME%\node.exe" goto local
node -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>22||m===22&&n>=12?0:1)" >nul 2>&1
if errorlevel 1 goto fetch
where npm.cmd >nul 2>&1 && goto setup
:fetch
echo Downloading the official Node.js runtime for this folder only...
curl.exe -fLSs --retry 2 "https://nodejs.org/dist/v22.24.0/%ARCHIVE%" -o "%ARCHIVE%" || goto failed
powershell.exe -NoProfile -Command "if ((Get-FileHash -Algorithm SHA256 -LiteralPath $env:ARCHIVE).Hash -ne $env:DIGEST) { exit 1 }" || goto failed
tar.exe -xf "%ARCHIVE%" || goto failed
del /q "%ARCHIVE%"
:local
set "PATH=%CD%\%RUNTIME%;%PATH%"
:setup
if exist "node_modules\.everlight-ready" goto run
echo Preparing Everlight Publisher. First use requires an internet connection.
call npm.cmd ci --include=optional --ignore-scripts --no-audit --no-fund
if errorlevel 1 goto failed
echo ready>node_modules\.everlight-ready
:run
node publisher.mjs %*
set "RESULT=%ERRORLEVEL%"
goto finish
:failed
echo Setup failed. Check your connection or install Node.js 22.12+ with npm and try again.
set "RESULT=1"
:finish
popd
if not defined EVERLIGHT_NO_PAUSE pause
exit /b %RESULT%
