@echo off
setlocal
title Mentor-Mentee - setup and start
cd /d "%~dp0"

echo ==========================================================
echo   Mentor-Mentee: one-click local setup and start
echo   Manual steps (SSH key, DB login): docs\STARTUP.md
echo ==========================================================
echo.

rem ---- 1. Git -------------------------------------------------
where git >nul 2>nul
if errorlevel 1 call :install Git.Git "Git"
if exist "%ProgramFiles%\Git\cmd\git.exe" set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
where git >nul 2>nul
if errorlevel 1 goto :need_restart

rem ---- 2. Node.js (22 or newer) -------------------------------
where node >nul 2>nul
if errorlevel 1 call :install OpenJS.NodeJS.LTS "Node.js LTS"
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 goto :need_restart

node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)"
if errorlevel 1 (
  echo Node.js 22 or newer is required. Found:
  node -v
  echo Install the latest LTS from https://nodejs.org and run this file again.
  goto :end_fail
)

rem ---- 3. OpenSSH client (built into Windows 10/11) ------------
where ssh >nul 2>nul
if errorlevel 1 (
  echo The Windows OpenSSH client is missing.
  echo Settings ^> System ^> Optional features ^> Add "OpenSSH Client", then run this again.
  goto :end_fail
)

rem ---- 4. Hand over to the Node setup script -------------------
rem The setup script may git-pull a newer copy of THIS file. cmd reads a .bat
rem line by line while running, so everything from here on is one ( ) block:
rem cmd parses the whole block before running it and exits inside it.
(
  node "%~dp0scripts\dev-setup.mjs" %*
  if errorlevel 1 (
    echo.
    pause
    exit /b 1
  )
  echo.
  echo Done. You can close this window.
  "%SystemRoot%\System32\timeout.exe" /t 10 /nobreak >nul 2>nul
  exit /b 0
)

:install
where winget >nul 2>nul
if errorlevel 1 (
  echo %~2 is not installed and winget is not available.
  echo Please install %~2 manually ^(see docs\STARTUP.md^), then run this again.
  goto :end_fail
)
echo Installing %~2 with winget...
winget install -e --id %~1 --silent --accept-package-agreements --accept-source-agreements
exit /b 0

:need_restart
echo.
echo A required tool was just installed or is not on PATH yet.
echo Close this window and double-click start-mentor-mentee.bat again.
goto :end_fail

:end_fail
echo.
pause
exit /b 1
