import { collectPerformanceSnapshot } from "./collector";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "COLLECT_PERFORMANCE") return false;

  try {
    const snapshot = collectPerformanceSnapshot({ screenshotBase64: message.screenshotBase64 });
    sendResponse({ ok: true, snapshot });
  } catch (error) {
    sendResponse({ ok: false, message: error instanceof Error ? error.message : "Unknown collection error" });
  }

  return true;
});
