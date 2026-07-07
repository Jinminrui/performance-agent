import { askReportQuestion } from "./apiClient";
import { analyzeCurrentTab, getActiveHttpTab } from "./orchestrator";

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "ANALYZE_CURRENT_TAB") {
    void handleAnalyze(sendResponse);
    return true;
  }

  if (message?.type === "ASK_REPORT_QUESTION") {
    const reportId = typeof message.reportId === "string" ? message.reportId.trim() : "";
    const question = typeof message.question === "string" ? message.question.trim() : "";

    if (reportId === "" || question === "" || question.length > 1000) {
      sendResponse({ ok: false, message: "Report id and question are required" });
      return true;
    }

    void askReportQuestion(reportId, question)
      .then((answer) => sendResponse({ ok: true, answer }))
      .catch((error) => sendResponse({ ok: false, message: error instanceof Error ? error.message : "Unknown chat error" }));
    return true;
  }

  return false;
});

async function handleAnalyze(sendResponse: (response: unknown) => void) {
  try {
    const tab = await getActiveHttpTab();
    const report = await analyzeCurrentTab(tab.tabId, tab.windowId);
    sendResponse({ ok: true, report });
  } catch (error) {
    sendResponse({ ok: false, message: error instanceof Error ? error.message : "Unknown analysis error" });
  }
}
