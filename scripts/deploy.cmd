@echo off
rem One-click deploy from Windows: double-click this file (or its Desktop shortcut).
rem Sends the committed code to the live server through scripts/deploy.sh.
title Deploy Playroom
cd /d "%~dp0.."
"%ProgramFiles%\Git\bin\bash.exe" scripts/deploy-check.sh
echo.
pause
