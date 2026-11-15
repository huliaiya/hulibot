@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
chcp 65001 >nul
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

if not exist "%QQpath%" (
    echo provided QQ path is invalid
    pause
    exit /b 1
)
"%HULIBOT_LAUNCHER_PATH%" "%QQPath%" "%HULIBOT_INJECT_PATH%" %*
set "hulibot_exit_code=%ERRORLEVEL%"

REM Optional: -q <QQ_NUMBER> for quick login, omit for QR code login
REM Example: "%HULIBOT_LAUNCHER_PATH%" "%QQPath%" "%HULIBOT_INJECT_PATH%" -q 123456

pause
exit /b %hulibot_exit_code%
