@echo off
node "%~dp0..\scripts\ship.cjs" browser
set "build_result=%errorlevel%"
pause
exit /b %build_result%
