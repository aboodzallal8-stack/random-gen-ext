const toggleBtn = document.getElementById("toggleBtn");
const copyBtn = document.getElementById("copyBtn");
const triesCountEl = document.getElementById("triesCount");
const lengthCountEl = document.getElementById("lengthCount");
const outputBox = document.getElementById("outputBox");
const targetInput = document.getElementById("targetInput");
const statusMsg = document.getElementById("statusMsg");

let lastGenerated = "";

function renderState(state) {
  triesCountEl.textContent = state.totalTries.toLocaleString();
  lengthCountEl.textContent = state.currentLength;
  outputBox.textContent = state.lastGenerated || "اضغط 'تشغيل' للبدء...";
  lastGenerated = state.lastGenerated;

  if (state.running) {
    toggleBtn.textContent = "إيقاف";
    toggleBtn.classList.add("running");
    statusMsg.textContent = state.matched ? "🎯 تم العثور على التطابق!" : "جاري التوليد المستمر...";
  } else {
    toggleBtn.textContent = "تشغيل";
    toggleBtn.classList.remove("running");
    statusMsg.textContent = state.matched ? "🎯 تم العثور على التطابق!" : "متوقف.";
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "STATE_UPDATE") renderState(msg.state);
});

chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
  if (res && res.state) renderState(res.state);
});

toggleBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
    const running = res?.state?.running;
    if (running) {
      chrome.runtime.sendMessage({ type: "STOP" });
    } else {
      chrome.runtime.sendMessage({ type: "START", target: targetInput.value.trim() });
    }
  });
});

copyBtn.addEventListener("click", () => {
  if (!lastGenerated) return;
  navigator.clipboard.writeText(lastGenerated);
  statusMsg.textContent = "✅ تم نسخ النص!";
});
