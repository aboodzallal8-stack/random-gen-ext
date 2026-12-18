@echo off
echo 🚀 تشغيل سيرفر الجسر...
start "" http://localhost:8765/monitor
node server.js
pause
