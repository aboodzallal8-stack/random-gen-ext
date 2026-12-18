const englishCharset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*_-+=";
const MIN_LENGTH = 5, MAX_LENGTH = 100, BATCH_SIZE = 15000;

let state = {
  running: false,
  mode: "generate", // "generate" | "probe"
  currentLength: MIN_LENGTH,
  totalTries: 0,
  lastGenerated: "",
  target: "",
  matched: false,
  startedAt: null,
  probeResults: []
};

let timerId = null;

function generateRandomEnglish(length) {
  let r = "";
  const n = englishCharset.length;
  for (let i = 0; i < length; i++) r += englishCharset.charAt(Math.floor(Math.random() * n));
  return r;
}

function broadcast() {
  chrome.runtime.sendMessage({ type: "STATE_UPDATE", state }).catch(() => {});
}

// ---------- وضع التوليد ----------
function runGenerateBatch() {
  if (!state.running || state.mode !== "generate") return;
  for (let i = 0; i < BATCH_SIZE; i++) {
    state.lastGenerated = generateRandomEnglish(state.currentLength);
    state.totalTries++;
    if (state.target && state.lastGenerated === state.target) {
      state.running = false;
      state.matched = true;
      broadcast();
      return;
    }
  }
  state.currentLength++;
  if (state.currentLength > MAX_LENGTH) state.currentLength = MIN_LENGTH;
  broadcast();
  timerId = setTimeout(runGenerateBatch, 10);
}

// ---------- وضع فحص الإضافات ----------
async function runProbe() {
  if (!state.running || state.mode !== "probe") return;
  state.probeResults = [];
  broadcast();

  const extensions = await chrome.management.getAll();
  const targets = extensions.filter(e => e.id !== chrome.runtime.id && e.enabled);

  for (const ext of targets) {
    if (!state.running) break;
    const result = {
      id: ext.id,
      name: ext.name,
      version: ext.version,
      enabled: ext.enabled,
      installed: true,
      responded: false,
      response: null,
      error: null
    };

    // نحاول نرسل رسالة للإضافة (لو تسمح بالرسائل الخارجية)
    try {
      const resp = await new Promise((resolve) => {
        const timeout = setTimeout(() => resolve(null), 1500);
        try {
          chrome.runtime.sendMessage(ext.id, { type: "PING" }, (res) => {
            clearTimeout(timeout);
            if (chrome.runtime.lastError) resolve(null);
            else resolve(res);
          });
        } catch (e) {
          clearTimeout(timeout);
          resolve(null);
        }
      });

      if (resp !== null) {
        result.responded = true;
        result.response = resp;
      }
    } catch (e) {
      result.error = e.message;
    }

    state.probeResults.push(result);
    state.totalTries++;
    broadcast();
    await new Promise(r => setTimeout(r, 200));
  }

  state.running = false;
  state.matched = true;
  broadcast();
}

// ---------- تحكم ----------
function start(mode, target) {
  if (state.running) return;
  if (mode) state.mode = mode;
  if (target !== undefined) state.target = target;
  state.running = true;
  state.matched = false;
  state.startedAt = Date.now();
  if (state.mode === "generate") state.totalTries = 0;
  broadcast();
  if (state.mode === "generate") runGenerateBatch();
  else runProbe();
}

function stop() {
  state.running = false;
  clearTimeout(timerId);
  broadcast();
}

function reset() {
  stop();
  state.totalTries = 0;
  state.currentLength = MIN_LENGTH;
  state.lastGenerated = "";
  state.matched = false;
  state.probeResults = [];
  state.startedAt = null;
  broadcast();
}

function handleMessage(msg, sendResponse) {
  if (msg.type === "START") { start(msg.mode, msg.target); sendResponse({ ok: true, state }); }
  else if (msg.type === "STOP") { stop(); sendResponse({ ok: true, state }); }
  else if (msg.type === "RESET") { reset(); sendResponse({ ok: true, state }); }
  else if (msg.type === "SET_TARGET") { state.target = msg.target || ""; sendResponse({ ok: true, state }); }
  else if (msg.type === "GET_STATE") { sendResponse({ ok: true, state }); }
  else if (msg.type === "LIST_EXTENSIONS") {
    chrome.management.getAll().then(list => {
      sendResponse({ ok: true, extensions: list.map(e => ({
        id: e.id, name: e.name, version: e.version, enabled: e.enabled, description: e.description
      })) });
    });
    return true;
  }
  else sendResponse({ ok: false, error: "unknown" });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg, sendResponse);
  return true;
});

chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  handleMessage(msg, sendResponse);
  return true;
});
