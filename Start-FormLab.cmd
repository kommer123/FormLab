@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js 24 first. & pause & exit /b 1)
where npm >nul 2>nul || (echo Please install npm with Node.js. & pause & exit /b 1)
if not defined PORT set "PORT=3000"
echo Once FormLab starts, open http://127.0.0.1:%PORT%/v5/ in your browser.
call npm start
if errorlevel 1 (pause & exit /b 1)
