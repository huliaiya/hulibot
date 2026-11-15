@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
chcp 65001 >nul
net session >nul 2>&1
if not errorlevel 1 goto :hulibot_admin
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher-elevate.ps1" powershell.exe "%~f0" %*
exit /b %ERRORLEVEL%

:hulibot_admin
echo Administrator mode detected.

set "HULIBOT_PATCH_PACKAGE=%cd%\qqnt.json"
set "HULIBOT_LOAD_PATH=%cd%\loadHulibot.js"
set "HULIBOT_INJECT_PATH=%cd%\HulibotWinBootHook.dll"
set "HULIBOT_LAUNCHER_PATH=%cd%\HulibotWinBootMain.exe"
set "HULIBOT_MAIN_PATH=%cd%\hulibot.mjs"
set "RetString="
for /f "tokens=2*" %%a in ('reg query "HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\QQ" /v "UninstallString"') do (
    set "RetString=%%~b"
    goto :hulibot_boot
)
echo QQ installation was not found in the registry.
pause
exit /b 1

:hulibot_boot
for %%a in ("%RetString%") do (
    set "pathWithoutUninstall=%%~dpa"
)

set "QQPath=%pathWithoutUninstall%QQ.exe"

if not exist "%QQPath%" (
    echo provided QQ path is invalid
    pause
    exit /b 1
)
"%HULIBOT_LAUNCHER_PATH%" "%QQPath%" "%HULIBOT_INJECT_PATH%" %*
exit /b %ERRORLEVEL%

REM Optional: -q <QQ_NUMBER> for quick login, omit for QR code login
REM Example: "%HULIBOT_LAUNCHER_PATH%" "%QQPath%" "%HULIBOT_INJECT_PATH%" -q 123456
