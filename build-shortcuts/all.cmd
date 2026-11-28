@echo off
node "%~dp0..\scripts\ship.cjs" all
set "build_result=%errorlevel%"
pause
exit /b %build_result%
