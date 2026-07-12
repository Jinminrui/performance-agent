import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultBudget, type AnalyzeRequest, type Report } from "@performance-agent/shared";
import { analyzeCurrentTab } from "./orchestrator";

const snapshot: AnalyzeRequest = {
  page: {
    url: "https://example.com/products",
    sanitizedUrl: "https://example.com/products",
    origin: "https://example.com",
    title: "Products",
    viewport: { width: 1440, height: 900 },
    userAgent: "Chrome",
    capturedAt: "2026-07-07T06:00:00.000Z"
  },
  metrics: {
    ttfbMs: 900,
    fcpMs: 1300,
    lcpMs: 3600,
    domContentLoadedMs: 2100,
    loadEventMs: 4200,
    totalTransferBytes: 1500000,
    requestCount: 42
  },
  lcp: null,
  resources: [],
  budget: defaultBudget,
  screenshot: {
    mimeType: "image/png",
    base64: "captured"
  }
};

const report: Report = {
  id: "report_1",
  score: 64,
  confidence: "high",
  pageTitle: "Products",
  pageUrl: "https://example.com/products",
  createdAt: "2026-07-07T06:01:00.000Z",
  executiveSummary: "页面首屏主要受 LCP 图片和 JS 体积影响。",
  metrics: snapshot.metrics,
  topIssues: [],
  allIssues: [],
  screenshotExpiresAt: "2026-07-14T06:01:00.000Z"
};

describe("analyzeCurrentTab", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("缺少 content script 接收端时会注入脚本并重试采集", async () => {
    const captureVisibleTab = vi.fn().mockResolvedValue("data:image/png;base64,captured");
    const sendMessage = vi
      .fn()
      .mockRejectedValueOnce(new Error("Could not establish connection. Receiving end does not exist."))
      .mockResolvedValueOnce({ ok: true, snapshot });
    const executeScript = vi.fn().mockResolvedValue([{ result: undefined }]);
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(report)
    });

    Object.defineProperty(globalThis, "chrome", {
      value: {
        tabs: { captureVisibleTab, sendMessage },
        scripting: { executeScript },
        storage: {
          local: {
            get: vi.fn().mockResolvedValue({}),
            set: vi.fn()
          }
        }
      },
      configurable: true
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await expect(analyzeCurrentTab(7, 9)).resolves.toEqual(report);

    expect(executeScript).toHaveBeenCalledWith({
      target: { tabId: 7 },
      files: ["content.js"]
    });
    expect(sendMessage).toHaveBeenCalledTimes(2);
  });
});
