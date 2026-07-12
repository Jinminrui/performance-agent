import type { AnalyzeRequest } from "@performance-agent/shared";
import { sanitizeUrl } from "./privacy";

type CollectOptions = {
  screenshotBase64: string;
};

type LcpPerformanceEntry = PerformanceEntry & { element?: Element; url?: string; size?: number };

const contentDefaultBudget = {
  lcpMs: 2500,
  fcpMs: 1800,
  ttfbMs: 800,
  totalTransferBytes: 2_000_000,
  jsTransferBytes: 500_000,
  cssTransferBytes: 200_000,
  imageTransferBytes: 1_000_000,
  requestCount: 80
} satisfies AnalyzeRequest["budget"];

let latestLcpEntry: LcpPerformanceEntry | undefined;

export function startLcpObserver() {
  if (typeof PerformanceObserver === "undefined") {
    return;
  }

  try {
    const observer = new PerformanceObserver((list) => {
      const entry = list.getEntries().at(-1) as LcpPerformanceEntry | undefined;
      if (entry) {
        latestLcpEntry = entry;
      }
    });
    observer.observe({ type: "largest-contentful-paint", buffered: true });
  } catch {
    latestLcpEntry = undefined;
  }
}

export function collectPerformanceSnapshot(options: CollectOptions): AnalyzeRequest {
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const paintEntries = performance.getEntriesByType("paint");
  const fcp = paintEntries.find((entry) => entry.name === "first-contentful-paint");
  const lcpEntry = findLatestLcpEntry();
  const url = window.location.href;
  const sanitizedUrl = sanitizeUrl(url);

  return {
    page: {
      url,
      sanitizedUrl,
      origin: window.location.origin,
      title: document.title,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      userAgent: navigator.userAgent,
      capturedAt: new Date().toISOString()
    },
    metrics: {
      ttfbMs: navigation ? navigation.responseStart - navigation.requestStart : null,
      fcpMs: fcp?.startTime ?? null,
      lcpMs: lcpEntry?.startTime ?? null,
      domContentLoadedMs: navigation ? navigation.domContentLoadedEventEnd : null,
      loadEventMs: navigation ? navigation.loadEventEnd : null,
      totalTransferBytes: resources.reduce((sum, resource) => sum + resource.transferSize, 0),
      requestCount: resources.length
    },
    lcp: lcpEntry ? buildLcpEvidence(lcpEntry) : null,
    resources: resources.map((resource) => ({
      url: resource.name,
      sanitizedUrl: sanitizeUrl(resource.name),
      type: inferResourceType(resource),
      initiatorType: resource.initiatorType,
      startTimeMs: resource.startTime,
      durationMs: resource.duration,
      transferSizeBytes: resource.transferSize,
      encodedBodySizeBytes: resource.encodedBodySize,
      decodedBodySizeBytes: resource.decodedBodySize
    })),
    budget: contentDefaultBudget,
    screenshot: { mimeType: "image/png", base64: options.screenshotBase64 }
  };
}

function findLatestLcpEntry() {
  return latestLcpEntry;
}

function buildLcpEvidence(entry: PerformanceEntry & { element?: Element; url?: string }) {
  const element = entry.element;
  const rect = element?.getBoundingClientRect();
  return {
    elementType: element?.tagName.toLowerCase() ?? "unknown",
    textSnippet: "",
    url: entry.url ? sanitizeUrl(entry.url) : "",
    renderTimeMs: entry.startTime,
    size: { width: rect?.width ?? 0, height: rect?.height ?? 0 },
    viewportRect: {
      x: rect?.x ?? 0,
      y: rect?.y ?? 0,
      width: rect?.width ?? 0,
      height: rect?.height ?? 0
    }
  };
}

function inferResourceType(resource: PerformanceResourceTiming) {
  if (resource.initiatorType) return resource.initiatorType;
  if (resource.name.endsWith(".js")) return "script";
  if (resource.name.endsWith(".css")) return "css";
  if (/\.(png|jpg|jpeg|webp|avif|gif)$/i.test(resource.name)) return "img";
  return "other";
}
