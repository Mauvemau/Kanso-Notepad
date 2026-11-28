@echo off
node "%~dp0..\scripts\ship.cjs" windows
set "build_result=%errorlevel%"
pause
exit /b %build_result%
