import { collectPerformanceSnapshot, startLcpObserver } from "./collector";

startLcpObserver();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "COLLECT_PERFORMANCE") return false;
  if (typeof message.screenshotBase64 !== "string" || message.screenshotBase64.length === 0) {
    sendResponse({ ok: false, message: "Screenshot is required" });
    return true;
  }

  try {
    const snapshot = collectPerformanceSnapshot({ screenshotBase64: message.screenshotBase64 });
    sendResponse({ ok: true, snapshot });
  } catch (error) {
    sendResponse({ ok: false, message: error instanceof Error ? error.message : "Unknown collection error" });
  }

  return true;
});
