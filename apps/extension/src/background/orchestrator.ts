import type { AnalyzeRequest, Report } from "@performance-agent/shared";
import { createReport } from "./apiClient";
import { getBudget } from "./budgetStore";

type ContentResponse =
  | { ok: true; snapshot: AnalyzeRequest }
  | { ok: false; message: string };

type CollectPerformanceMessage = {
  type: "COLLECT_PERFORMANCE";
  screenshotBase64: string;
};

export async function analyzeCurrentTab(tabId: number, windowId: number): Promise<Report> {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const screenshotBase64 = dataUrl.replace(/^data:image\/png;base64,/, "");

  const response = await chrome.tabs.sendMessage<CollectPerformanceMessage, ContentResponse>(tabId, {
    type: "COLLECT_PERFORMANCE",
    screenshotBase64
  });

  if (!response.ok) {
    throw new Error(response.message);
  }

  const budget = await getBudget();
  return createReport({ ...response.snapshot, budget });
}

export async function getActiveHttpTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.windowId || !tab.url) {
    throw new Error("No active tab found");
  }

  if (!tab.url.startsWith("http://") && !tab.url.startsWith("https://")) {
    throw new Error("This page cannot be analyzed");
  }

  return { tabId: tab.id, windowId: tab.windowId, url: tab.url, title: tab.title ?? "" };
}
