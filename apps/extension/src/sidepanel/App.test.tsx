import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReportView } from "./App";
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

describe("ReportView", () => {
  it("shows top issue, evidence, and executive summary", () => {
    render(<ReportView report={report} />);

    expect(screen.getByText("Products")).toBeInTheDocument();
    expect(screen.getByText("LCP 超过预算")).toBeInTheDocument();
    expect(screen.getByText("LCP 3900ms，高于预算 2500ms。")).toBeInTheDocument();
    expect(screen.getByText("Products 的加载体验主要受 LCP 影响。")).toBeInTheDocument();
  });
});
