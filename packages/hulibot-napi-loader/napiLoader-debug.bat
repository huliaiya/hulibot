@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
chcp 65001
set "HULIBOT_INJECT_PATH=%cd%\napiloader.dll"
set "HULIBOT_LAUNCHER_PATH=%cd%\napimain.exe"
set "HULIBOT_MAIN_PATH=%cd%\nativeLoader.cjs"
set HULIBOT_DEBUG_CONSOLE=1
:loop_read
for /f "tokens=2*" %%a in ('reg query "HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\QQ" /v "UninstallString"') do (
     set "RetString=%%~b"
    goto :hulibot_boot
)

:hulibot_boot
for %%a in ("%RetString%") do (
    set "pathWithoutUninstall=%%~dpa"
)

set "QQPath=%pathWithoutUninstall%QQ.exe"

if not exist "%QQpath%" (
    echo provided QQ path is invalid
    pause
    exit /b
)

set HULIBOT_MAIN_PATH=%HULIBOT_MAIN_PATH:\=/%

"%HULIBOT_LAUNCHER_PATH%" "%QQPath%" "%HULIBOT_INJECT_PATH%" "%HULIBOT_MAIN_PATH%"

pause
