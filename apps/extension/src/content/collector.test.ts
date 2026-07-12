import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectPerformanceSnapshot, startLcpObserver } from "./collector";

describe("collectPerformanceSnapshot", () => {
  beforeEach(() => {
    window.history.pushState({}, "", "/products?token=secret#checkout");
    document.title = "Products";
    window.innerWidth = 1440;
    window.innerHeight = 900;
    Object.defineProperty(navigator, "userAgent", {
      value: "TestAgent/1.0",
      configurable: true
    });
  });

  it("sanitizes page and resource urls while keeping screenshot data intact", () => {
    const navigationEntry = {
      responseStart: 120,
      requestStart: 20,
      domContentLoadedEventEnd: 340,
      loadEventEnd: 560
    } as PerformanceNavigationTiming;
    const resourceEntry = {
      name: "https://cdn.example.com/app.js?cache=123#hash",
      initiatorType: "",
      startTime: 12,
      duration: 34,
      transferSize: 56,
      encodedBodySize: 78,
      decodedBodySize: 90
    } as PerformanceResourceTiming;

    const getEntriesByType = vi.spyOn(performance, "getEntriesByType");
    getEntriesByType.mockImplementation((type: string) => {
      if (type === "navigation") return [navigationEntry] as PerformanceEntryList;
      if (type === "resource") return [resourceEntry] as PerformanceEntryList;
      if (type === "paint") return [] as PerformanceEntryList;
      if (type === "largest-contentful-paint") return [] as PerformanceEntryList;
      return [] as PerformanceEntryList;
    });

    const snapshot = collectPerformanceSnapshot({ screenshotBase64: "abc" });

    expect(snapshot.page.sanitizedUrl).toBe("http://localhost:3000/products");
    const resource = snapshot.resources[0];
    if (!resource) {
      throw new Error("Expected a resource entry");
    }
    expect(resource.sanitizedUrl).toBe("https://cdn.example.com/app.js");
    expect(snapshot.screenshot.base64).toBe("abc");
    expect(snapshot.screenshot.base64).not.toContain("?");
    expect(snapshot.screenshot.base64).not.toContain("#");
  });

  it("sanitizes lcp evidence urls and removes text snippets from observed lcp entries", () => {
    const lcpElement = {
      tagName: "IMG",
      textContent: "Sensitive checkout text",
      getBoundingClientRect: () => ({ x: 10, y: 20, width: 300, height: 200 })
    } as unknown as Element;
    const lcpEntry = {
      startTime: 1234,
      url: "https://example.com/hero.jpg?token=secret#hash",
      element: lcpElement
    } as PerformanceEntry & { element?: Element; url?: string };
    const navigationEntry = {
      responseStart: 120,
      requestStart: 20,
      domContentLoadedEventEnd: 340,
      loadEventEnd: 560
    } as PerformanceNavigationTiming;

    const getEntriesByType = vi.spyOn(performance, "getEntriesByType");
    getEntriesByType.mockImplementation((type: string) => {
      if (type === "navigation") return [navigationEntry] as PerformanceEntryList;
      if (type === "resource") return [] as PerformanceEntryList;
      if (type === "paint") return [] as PerformanceEntryList;
      return [] as PerformanceEntryList;
    });
    const observe = vi.fn();
    const PerformanceObserverMock = vi.fn().mockImplementation((callback: PerformanceObserverCallback) => {
      callback(
        {
          getEntries: () => [lcpEntry]
        } as PerformanceObserverEntryList,
        {} as PerformanceObserver
      );
      return { observe };
    });
    Object.defineProperty(globalThis, "PerformanceObserver", {
      value: PerformanceObserverMock,
      configurable: true
    });

    startLcpObserver();
    const snapshot = collectPerformanceSnapshot({ screenshotBase64: "abc" });

    expect(observe).toHaveBeenCalledWith({ type: "largest-contentful-paint", buffered: true });
    expect(getEntriesByType).not.toHaveBeenCalledWith("largest-contentful-paint");
    expect(snapshot.lcp?.url).toBe("https://example.com/hero.jpg");
    expect(snapshot.lcp?.textSnippet).toBe("");
    expect(snapshot.lcp?.textSnippet).not.toContain("Sensitive checkout text");
  });
});
