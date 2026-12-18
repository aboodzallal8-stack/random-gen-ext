const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 8765;
const STATE_FILE = path.join(__dirname, "state.json");

// حالة مشتركة (تتحدث من الإضافة)
let state = {
  running: false,
  currentLength: 5,
  totalTries: 0,
  lastGenerated: "",
  target: "",
  matched: false,
  startedAt: null,
  lastUpdate: 0
};

// قراءة الحالة من ملف لو موجود
try {
  if (fs.existsSync(STATE_FILE)) {
    state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  }
} catch (e) {}

function saveState() {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  } catch (e) {}
}

const server = http.createServer((req, res) => {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  // API: حالة
  if (url.pathname === "/state") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(state));
    return;
  }

  // API: تحديث الحالة من الإضافة
  if (url.pathname === "/update" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        state = { ...state, ...data, lastUpdate: Date.now() };
        saveState();
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // API: أوامر (START/STOP/RESET/SET_TARGET)
  if (url.pathname === "/command" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        state.command = data; // الإضافة تقرأ الأمر من هنا
        state.commandAt = Date.now();
        saveState();
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, command: data }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // API: أمر سريع عبر GET
  if (url.pathname === "/start") {
    state.command = { type: "START", target: url.searchParams.get("target") || "" };
    state.commandAt = Date.now();
    saveState();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, command: state.command }));
    return;
  }
  if (url.pathname === "/stop") {
    state.command = { type: "STOP" };
    state.commandAt = Date.now();
    saveState();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // صفحة المراقبة
  if (url.pathname === "/" || url.pathname === "/monitor") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(fs.readFileSync(path.join(__dirname, "monitor.html")));
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`✅ سيرفر الجسر شغال على http://localhost:${PORT}`);
  console.log(`📊 افتح المراقبة: http://localhost:${PORT}/monitor`);
});
