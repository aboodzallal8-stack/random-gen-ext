#!/bin/bash
echo "🚀 تشغيل سيرفر الجسر..."
(sleep 1 && open http://localhost:8765/monitor 2>/dev/null || xdg-open http://localhost:8765/monitor 2>/dev/null) &
node server.js
