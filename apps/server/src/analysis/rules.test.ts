import { describe, expect, it } from "vitest";
import { defaultBudget, type AnalyzeRequest } from "@performance-agent/shared";
import { analyzePerformance } from "./rules";

const baseRequest: AnalyzeRequest = {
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
    fcpMs: 1500,
    lcpMs: 3900,
    domContentLoadedMs: 2200,
    loadEventMs: 4800,
    totalTransferBytes: 2_800_000,
    requestCount: 91
  },
  lcp: {
    elementType: "img",
    textSnippet: "",
    url: "https://example.com/hero.jpg",
    renderTimeMs: 3900,
    size: { width: 920, height: 520 },
    viewportRect: { x: 80, y: 120, width: 920, height: 520 }
  },
  resources: [
    {
      url: "https://example.com/hero.jpg",
      sanitizedUrl: "https://example.com/hero.jpg",
      type: "img",
      initiatorType: "img",
      startTimeMs: 700,
      durationMs: 1800,
      transferSizeBytes: 1_250_000,
      encodedBodySizeBytes: 1_250_000,
      decodedBodySizeBytes: 1_250_000
    },
    {
      url: "https://example.com/app.js",
      sanitizedUrl: "https://example.com/app.js",
      type: "script",
      initiatorType: "script",
      startTimeMs: 200,
      durationMs: 1300,
      transferSizeBytes: 620_000,
      encodedBodySizeBytes: 620_000,
      decodedBodySizeBytes: 1_500_000
    }
  ],
  budget: defaultBudget,
  screenshot: { mimeType: "image/png", base64: "iVBORw0KGgo=" }
};

describe("analyzePerformance", () => {
  it("prioritizes slow LCP and links evidence to the LCP resource", () => {
    const result = analyzePerformance(baseRequest);

    expect(result.score).toBeLessThan(80);
    expect(result.confidence).toBe("high");
    expect(result.topIssues[0]?.id).toBe("lcp_slow");
    expect(result.topIssues[0]?.evidence.join(" ")).toContain("3900ms");
    expect(result.topIssues[0]?.evidence.join(" ")).toContain("hero.jpg");
  });

  it("marks confidence low when key paint metrics are missing", () => {
    const result = analyzePerformance({
      ...baseRequest,
      metrics: { ...baseRequest.metrics, fcpMs: null, lcpMs: null }
    });

    expect(result.confidence).toBe("low");
    expect(result.topIssues[0]?.id).toBe("metrics_incomplete");
    expect(result.topIssues[0]?.evidence).toEqual(["FCP 缺失。", "LCP 缺失。"]);
  });

  it("reports JS, image, and request count budget issues", () => {
    const result = analyzePerformance(baseRequest);
    const issueIds = result.allIssues.map((issue) => issue.id);

    expect(issueIds).toContain("js_budget_exceeded");
    expect(issueIds).toContain("image_budget_exceeded");
    expect(issueIds).toContain("request_count_high");
  });

  it("reports css and total transfer budget issues", () => {
    const result = analyzePerformance({
      ...baseRequest,
      metrics: { ...baseRequest.metrics, totalTransferBytes: 2_500_000 },
      resources: [
        ...baseRequest.resources,
        {
          url: "https://example.com/app.css",
          sanitizedUrl: "https://example.com/app.css",
          type: "css",
          initiatorType: "css",
          startTimeMs: 100,
          durationMs: 120,
          transferSizeBytes: 260_000,
          encodedBodySizeBytes: 260_000,
          decodedBodySizeBytes: 260_000
        }
      ],
      budget: {
        ...defaultBudget,
        cssTransferBytes: 200_000,
        totalTransferBytes: 2_000_000
      }
    });
    const issueIds = result.allIssues.map((issue) => issue.id);

    expect(issueIds).toContain("css_budget_exceeded");
    expect(issueIds).toContain("total_budget_exceeded");
  });

  it("keeps only three top issues and sorts higher severity first", () => {
    const result = analyzePerformance(baseRequest);

    expect(result.topIssues).toHaveLength(3);
    expect(result.topIssues.map((issue) => issue.severity)).toEqual(["high", "medium", "medium"]);
    expect(result.topIssues[0]?.id).toBe("lcp_slow");
  });
});
