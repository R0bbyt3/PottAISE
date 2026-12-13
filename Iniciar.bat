@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Instale o Node.js em nodejs.org e tente de novo. & pause & exit /b 1)
if not exist node_modules\qrcode call npm ci --omit=dev
node server.js
pause
