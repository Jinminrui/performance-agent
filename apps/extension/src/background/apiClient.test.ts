import { beforeEach, describe, expect, it, vi } from "vitest";
import { askReportQuestion, createReport } from "./apiClient";

const reportFixture = {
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
  topIssues: [],
  allIssues: [],
  screenshotExpiresAt: "2026-07-14T06:01:00.000Z"
} as const;

describe("apiClient", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("reports fetch failures for createReport", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 500
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await expect(
      createReport({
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
        budget: {
          lcpMs: 2500,
          fcpMs: 1800,
          ttfbMs: 800,
          totalTransferBytes: 2000000,
          jsTransferBytes: 500000,
          cssTransferBytes: 200000,
          imageTransferBytes: 1000000,
          requestCount: 80
        },
        screenshot: {
          mimeType: "image/png",
          base64: "abc"
        }
      })
    ).rejects.toThrow("Create report failed with 500");
  });

  it("wraps invalid JSON responses for createReport", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected token"))
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await expect(
      createReport({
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
        budget: {
          lcpMs: 2500,
          fcpMs: 1800,
          ttfbMs: 800,
          totalTransferBytes: 2000000,
          jsTransferBytes: 500000,
          cssTransferBytes: 200000,
          imageTransferBytes: 1000000,
          requestCount: 80
        },
        screenshot: {
          mimeType: "image/png",
          base64: "abc"
        }
      })
    ).rejects.toThrow("Invalid create report response");
  });

  it("wraps invalid schema responses for createReport", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({})
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await expect(
      createReport({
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
        budget: {
          lcpMs: 2500,
          fcpMs: 1800,
          ttfbMs: 800,
          totalTransferBytes: 2000000,
          jsTransferBytes: 500000,
          cssTransferBytes: 200000,
          imageTransferBytes: 1000000,
          requestCount: 80
        },
        screenshot: {
          mimeType: "image/png",
          base64: "abc"
        }
      })
    ).rejects.toThrow("Invalid create report response: invalid schema");
  });

  it("wraps invalid JSON responses for askReportQuestion", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected token"))
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await expect(askReportQuestion("report_1", "为什么慢？")).rejects.toThrow(
      "Invalid chat response: invalid JSON"
    );
  });

  it("wraps invalid schema responses for askReportQuestion", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({})
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await expect(askReportQuestion("report_1", "为什么慢？")).rejects.toThrow(
      "Invalid chat response: invalid schema"
    );
  });

  it("parses a successful createReport response", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(reportFixture)
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await expect(
      createReport({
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
        budget: {
          lcpMs: 2500,
          fcpMs: 1800,
          ttfbMs: 800,
          totalTransferBytes: 2000000,
          jsTransferBytes: 500000,
          cssTransferBytes: 200000,
          imageTransferBytes: 1000000,
          requestCount: 80
        },
        screenshot: {
          mimeType: "image/png",
          base64: "abc"
        }
      })
    ).resolves.toMatchObject({
      id: "report_1",
      score: 64,
      pageTitle: "Products"
    });
  });
});
