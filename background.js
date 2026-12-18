const englishCharset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*_-+=";

const MIN_LENGTH = 5;
const MAX_LENGTH = 100;
const BATCH_SIZE = 15000;

let state = {
  running: false,
  currentLength: MIN_LENGTH,
  totalTries: 0,
  lastGenerated: "",
  target: "",
  matched: false,
  startedAt: null
};

let timerId = null;

function generateRandomEnglish(length) {
  let result = "";
  const n = englishCharset.length;
  for (let i = 0; i < length; i++) {
    result += englishCharset.charAt(Math.floor(Math.random() * n));
  }
  return result;
}

function broadcast() {
  chrome.runtime.sendMessage({ type: "STATE_UPDATE", state }).catch(() => {});
}

function runBatch() {
  if (!state.running) return;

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
  if (state.currentLength > MAX_LENGTH) {
    state.currentLength = MIN_LENGTH;
  }

  broadcast();
  timerId = setTimeout(runBatch, 10);
}

function start(target) {
  if (state.running) return;
  if (target !== undefined) state.target = target;
  state.running = true;
  state.matched = false;
  state.startedAt = Date.now();
  broadcast();
  runBatch();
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
  state.startedAt = null;
  broadcast();
}

function handleMessage(msg, sendResponse) {
  if (msg.type === "START") {
    start(msg.target);
    sendResponse({ ok: true, state });
  } else if (msg.type === "STOP") {
    stop();
    sendResponse({ ok: true, state });
  } else if (msg.type === "RESET") {
    reset();
    sendResponse({ ok: true, state });
  } else if (msg.type === "SET_TARGET") {
    state.target = msg.target || "";
    sendResponse({ ok: true, state });
  } else if (msg.type === "GET_STATE") {
    sendResponse({ ok: true, state });
  } else {
    sendResponse({ ok: false, error: "unknown type" });
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg, sendResponse);
  return true;
});

chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  handleMessage(msg, sendResponse);
  return true;
});

chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get(["running", "target"], (data) => {
    if (data.running) {
      state.target = data.target || "";
      start();
    }
  });
});

setInterval(() => {
  chrome.storage.local.set({ running: state.running, target: state.target });
}, 5000);
