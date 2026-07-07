import { describe, expect, it } from "vitest";
import { analyzeRequestSchema, defaultBudget, reportSchema } from "./schemas";

describe("shared schemas", () => {
  it("accepts a minimal analyze request with performance evidence", () => {
    const parsed = analyzeRequestSchema.parse({
      page: {
        url: "https://example.com/products?token=hidden",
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
      lcp: {
        elementType: "img",
        textSnippet: "",
        url: "https://example.com/hero.jpg",
        renderTimeMs: 3600,
        size: { width: 920, height: 520 },
        viewportRect: { x: 120, y: 80, width: 920, height: 520 }
      },
      resources: [
        {
          url: "https://example.com/app.js",
          sanitizedUrl: "https://example.com/app.js",
          type: "script",
          initiatorType: "script",
          startTimeMs: 100,
          durationMs: 1200,
          transferSizeBytes: 520000,
          encodedBodySizeBytes: 520000,
          decodedBodySizeBytes: 980000
        }
      ],
      budget: defaultBudget,
      screenshot: {
        mimeType: "image/png",
        base64: "iVBORw0KGgo="
      }
    });

    expect(parsed.metrics.lcpMs).toBe(3600);
    expect(parsed.resources[0]?.sanitizedUrl).toBe("https://example.com/app.js");
  });

  it("accepts reports with up to three priority issues", () => {
    const issue = {
      id: "lcp_slow",
      title: "LCP 超过预算",
      severity: "high",
      impact: "首屏最大内容出现较晚。",
      evidence: ["LCP 3600ms，高于预算 2500ms。"],
      recommendation: "优先优化 LCP 元素资源体积和加载优先级。",
      estimatedGain: "可能降低 500ms 以上 LCP。",
      ownerHint: "frontend"
    };

    const parsed = reportSchema.parse({
      id: "report_1",
      score: 64,
      confidence: "high",
      pageTitle: "Products",
      pageUrl: "https://example.com/products",
      createdAt: "2026-07-07T06:01:00.000Z",
      executiveSummary: "页面首屏主要受 LCP 图片和 JS 体积影响，建议先优化图片和关键脚本。",
      metrics: {
        ttfbMs: 900,
        fcpMs: 1300,
        lcpMs: 3600,
        domContentLoadedMs: 2100,
        loadEventMs: 4200,
        totalTransferBytes: 1500000,
        requestCount: 42
      },
      topIssues: [
        issue,
        { ...issue, id: "js_heavy", title: "JS 体积超过预算" },
        { ...issue, id: "ttfb_slow", title: "TTFB 超过预算" }
      ],
      allIssues: [],
      screenshotExpiresAt: "2026-07-14T06:01:00.000Z"
    });

    expect(parsed.topIssues[0]?.severity).toBe("high");
  });

  it("rejects reports with more than three priority issues", () => {
    const issue = {
      id: "lcp_slow",
      title: "LCP 超过预算",
      severity: "high",
      impact: "首屏最大内容出现较晚。",
      evidence: ["LCP 3600ms，高于预算 2500ms。"],
      recommendation: "优先优化 LCP 元素资源体积和加载优先级。",
      estimatedGain: "可能降低 500ms 以上 LCP。",
      ownerHint: "frontend"
    };

    expect(() =>
      reportSchema.parse({
        id: "report_1",
        score: 64,
        confidence: "high",
        pageTitle: "Products",
        pageUrl: "https://example.com/products",
        createdAt: "2026-07-07T06:01:00.000Z",
        executiveSummary: "页面首屏主要受 LCP 图片和 JS 体积影响，建议先优化图片和关键脚本。",
        metrics: {
          ttfbMs: 900,
          fcpMs: 1300,
          lcpMs: 3600,
          domContentLoadedMs: 2100,
          loadEventMs: 4200,
          totalTransferBytes: 1500000,
          requestCount: 42
        },
        topIssues: [
          issue,
          { ...issue, id: "js_heavy", title: "JS 体积超过预算" },
          { ...issue, id: "ttfb_slow", title: "TTFB 超过预算" },
          { ...issue, id: "image_heavy", title: "图片体积超过预算" }
        ],
        allIssues: [],
        screenshotExpiresAt: "2026-07-14T06:01:00.000Z"
      })
    ).toThrow();
  });
});
