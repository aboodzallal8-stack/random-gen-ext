const toggleBtn = document.getElementById("toggleBtn");
const openCtrlBtn = document.getElementById("openCtrlBtn");
const triesCountEl = document.getElementById("triesCount");
const lengthCountEl = document.getElementById("lengthCount");
const outputBox = document.getElementById("outputBox");
const statusMsg = document.getElementById("statusMsg");

function renderState(s) {
  triesCountEl.textContent = (s.totalTries || 0).toLocaleString();
  lengthCountEl.textContent = s.currentLength || 5;
  outputBox.textContent = s.lastGenerated || "جاهز...";
  if (s.running) {
    toggleBtn.textContent = "إيقاف";
    toggleBtn.classList.add("running");
    statusMsg.textContent = "جاري التشغيل...";
  } else {
    toggleBtn.textContent = "تشغيل";
    toggleBtn.classList.remove("running");
    statusMsg.textContent = s.matched ? "🎯 انتهى" : "متوقف";
  }
}

chrome.runtime.onMessage.addListener(m => {
  if (m.type === "STATE_UPDATE") renderState(m.state);
});

chrome.runtime.sendMessage({ type: "GET_STATE" }, r => {
  if (r && r.state) renderState(r.state);
});

toggleBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "GET_STATE" }, r => {
    if (r?.state?.running) chrome.runtime.sendMessage({ type: "STOP" });
    else chrome.runtime.sendMessage({ type: "START", mode: "generate", target: "" });
  });
});

openCtrlBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("control.html") });
});
