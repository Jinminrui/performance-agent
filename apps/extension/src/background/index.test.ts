import { beforeEach, describe, expect, it, vi } from "vitest";
import { API_BASE_URL } from "../shared/config";

describe("background message listener", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("rejects malformed ask report question messages without calling the network", async () => {
    const onInstalledAddListener = vi.fn();
    const onMessageAddListener = vi.fn();
    const setPanelBehavior = vi.fn();
    const fetchSpy = vi.fn();

    Object.defineProperty(globalThis, "chrome", {
      value: {
        runtime: {
          onInstalled: { addListener: onInstalledAddListener },
          onMessage: { addListener: onMessageAddListener }
        },
        sidePanel: { setPanelBehavior }
      },
      configurable: true
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await import("./index");

    const listener = onMessageAddListener.mock.calls[0]?.[0];
    if (typeof listener !== "function") {
      throw new Error("Expected message listener to be registered");
    }

    const sendResponse = vi.fn();
    const result = listener({ type: "ASK_REPORT_QUESTION", question: "" }, {}, sendResponse);

    expect(result).toBe(true);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      message: "Report id and question are required"
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects ask report question messages with missing or blank report ids without calling the network", async () => {
    const onInstalledAddListener = vi.fn();
    const onMessageAddListener = vi.fn();
    const setPanelBehavior = vi.fn();
    const fetchSpy = vi.fn();

    Object.defineProperty(globalThis, "chrome", {
      value: {
        runtime: {
          onInstalled: { addListener: onInstalledAddListener },
          onMessage: { addListener: onMessageAddListener }
        },
        sidePanel: { setPanelBehavior }
      },
      configurable: true
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await import("./index");

    const listener = onMessageAddListener.mock.calls[0]?.[0];
    if (typeof listener !== "function") {
      throw new Error("Expected message listener to be registered");
    }

    const sendResponseMissing = vi.fn();
    const missingResult = listener({ type: "ASK_REPORT_QUESTION", question: "为什么慢？" }, {}, sendResponseMissing);

    expect(missingResult).toBe(true);
    expect(sendResponseMissing).toHaveBeenCalledWith({
      ok: false,
      message: "Report id and question are required"
    });

    const sendResponseBlank = vi.fn();
    const blankResult = listener(
      { type: "ASK_REPORT_QUESTION", reportId: "   ", question: "为什么慢？" },
      {},
      sendResponseBlank
    );

    expect(blankResult).toBe(true);
    expect(sendResponseBlank).toHaveBeenCalledWith({
      ok: false,
      message: "Report id and question are required"
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("trims ask report question payload values before calling the api", async () => {
    const onInstalledAddListener = vi.fn();
    const onMessageAddListener = vi.fn();
    const setPanelBehavior = vi.fn();
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        answer: "可以先检查 CPU 和内存",
        citedEvidence: ["cpu-high"]
      })
    });

    Object.defineProperty(globalThis, "chrome", {
      value: {
        runtime: {
          onInstalled: { addListener: onInstalledAddListener },
          onMessage: { addListener: onMessageAddListener }
        },
        sidePanel: { setPanelBehavior }
      },
      configurable: true
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await import("./index");

    const listener = onMessageAddListener.mock.calls[0]?.[0];
    if (typeof listener !== "function") {
      throw new Error("Expected message listener to be registered");
    }

    const sendResponse = vi.fn();
    const result = listener(
      { type: "ASK_REPORT_QUESTION", reportId: " report_1 ", question: " 为什么慢？ " },
      {},
      sendResponse
    );

    expect(result).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(`${API_BASE_URL}/api/reports/report_1/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "为什么慢？" })
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sendResponse).toHaveBeenCalledWith({
      ok: true,
      answer: {
        answer: "可以先检查 CPU 和内存",
        citedEvidence: ["cpu-high"]
      }
    });
  });

  it("rejects overlong ask report question messages without calling the network", async () => {
    const onInstalledAddListener = vi.fn();
    const onMessageAddListener = vi.fn();
    const setPanelBehavior = vi.fn();
    const fetchSpy = vi.fn();

    Object.defineProperty(globalThis, "chrome", {
      value: {
        runtime: {
          onInstalled: { addListener: onInstalledAddListener },
          onMessage: { addListener: onMessageAddListener }
        },
        sidePanel: { setPanelBehavior }
      },
      configurable: true
    });
    Object.defineProperty(globalThis, "fetch", {
      value: fetchSpy,
      configurable: true
    });

    await import("./index");

    const listener = onMessageAddListener.mock.calls[0]?.[0];
    if (typeof listener !== "function") {
      throw new Error("Expected message listener to be registered");
    }

    const sendResponse = vi.fn();
    const result = listener(
      { type: "ASK_REPORT_QUESTION", reportId: "report_1", question: "a".repeat(1001) },
      {},
      sendResponse
    );

    expect(result).toBe(true);
    expect(sendResponse).toHaveBeenCalledWith({
      ok: false,
      message: "Report id and question are required"
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
