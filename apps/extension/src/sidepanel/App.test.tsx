import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App, ReportView } from "./App";
import type { Report } from "@performance-agent/shared";

const report: Report = {
  id: "report_1",
  score: 72,
  confidence: "high",
  pageTitle: "Products",
  pageUrl: "https://example.com/products",
  createdAt: "2026-07-07T06:01:00.000Z",
  executiveSummary: "Products 的加载体验主要受 LCP 影响。",
  metrics: {
    ttfbMs: 900,
    fcpMs: 1300,
    lcpMs: 3900,
    domContentLoadedMs: 2100,
    loadEventMs: 4200,
    totalTransferBytes: 2_100_000,
    requestCount: 84
  },
  topIssues: [
    {
      id: "lcp_slow",
      title: "LCP 超过预算",
      severity: "high",
      impact: "首屏最大内容出现较晚。",
      evidence: ["LCP 3900ms，高于预算 2500ms。"],
      recommendation: "优化 LCP 图片。",
      estimatedGain: "可能降低 500ms 以上 LCP。",
      ownerHint: "frontend"
    }
  ],
  allIssues: [],
  screenshotExpiresAt: "2026-07-14T06:01:00.000Z"
};

afterEach(() => {
  cleanup();
});

describe("ReportView", () => {
  it("shows top issue, evidence, and executive summary", () => {
    render(<ReportView report={report} />);

    expect(screen.getByText("Products")).toBeInTheDocument();
    expect(screen.getByText("LCP 超过预算")).toBeInTheDocument();
    expect(screen.getByText("LCP 3900ms，高于预算 2500ms。")).toBeInTheDocument();
    expect(screen.getByText("Products 的加载体验主要受 LCP 影响。")).toBeInTheDocument();
  });
});

describe("App", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, "chrome", {
      value: {
        tabs: {
          query: vi.fn()
        },
        runtime: {
          sendMessage: vi.fn()
        }
      },
      configurable: true
    });
  });

  it("取消上传时不发送消息并显示取消状态", async () => {
    const query = vi.mocked(chrome.tabs.query);
    const sendMessage = vi.mocked(chrome.runtime.sendMessage);
    query.mockResolvedValue([{ url: "http://example.com" } as chrome.tabs.Tab]);
    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "一键分析" }));

    await waitFor(() => {
      expect(screen.getByText("已取消上传")).toBeInTheDocument();
    });
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("分析失败时显示错误消息", async () => {
    const query = vi.mocked(chrome.tabs.query);
    const sendMessage = vi.mocked(chrome.runtime.sendMessage);
    query.mockResolvedValue([{ url: "http://example.com" } as chrome.tabs.Tab]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    sendMessage.mockRejectedValue(new Error("boom"));

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "一键分析" }));

    await waitFor(() => {
      expect(screen.getByText("boom")).toBeInTheDocument();
    });
  });

  it("提问时会发送 trim 后的问题", async () => {
    const query = vi.mocked(chrome.tabs.query);
    const sendMessage = vi.mocked(chrome.runtime.sendMessage);
    query.mockResolvedValue([{ url: "http://example.com" } as chrome.tabs.Tab]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    sendMessage
      .mockResolvedValueOnce({
        ok: true,
        report
      })
      .mockResolvedValueOnce({
        ok: true,
        answer: {
          answer: "因为图片过大",
          citedEvidence: ["LCP 3900ms"]
        }
      });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "一键分析" }));

    await waitFor(() => {
      expect(screen.getByText("分析完成")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText("例如：为什么首屏慢？"), {
      target: { value: "  为什么首屏慢？  " }
    });
    fireEvent.click(screen.getByRole("button", { name: "提问" }));

    await waitFor(() => {
      expect(sendMessage).toHaveBeenLastCalledWith({
        type: "ASK_REPORT_QUESTION",
        reportId: report.id,
        question: "为什么首屏慢？"
      });
    });
  });
});
