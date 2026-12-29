@echo off
echo Starting NEXCHAT backend...
start "NEXCHAT Backend" cmd /k "cd /d C:\Users\HP\NextChat\server && npm run dev"
echo Starting NEXCHAT frontend...
start "NEXCHAT Frontend" cmd /k "cd /d C:\Users\HP\NextChat\client && npm run dev"
echo.
echo NEXCHAT is starting.
echo Frontend: http://localhost:5173
echo Backend:  http://localhost:5000/api/health
timeout /t 2 >nul
start "" http://localhost:5173

