import { beforeEach, describe, expect, it, vi } from "vitest";

describe("content message listener", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("rejects collect requests without screenshot data", async () => {
    const addListener = vi.fn();
    Object.defineProperty(globalThis, "chrome", {
      value: { runtime: { onMessage: { addListener } } },
      configurable: true
    });

    await import("./index");
    const listener = addListener.mock.calls[0]?.[0];
    if (typeof listener !== "function") {
      throw new Error("Expected message listener to be registered");
    }
    const sendResponse = vi.fn();

    const result = listener({ type: "COLLECT_PERFORMANCE" }, {}, sendResponse);

    expect(result).toBe(true);
    expect(sendResponse).toHaveBeenCalledWith({ ok: false, message: "Screenshot is required" });
  });

  it("ignores unrelated messages", async () => {
    const addListener = vi.fn();
    Object.defineProperty(globalThis, "chrome", {
      value: { runtime: { onMessage: { addListener } } },
      configurable: true
    });

    await import("./index");
    const listener = addListener.mock.calls[0]?.[0];
    if (typeof listener !== "function") {
      throw new Error("Expected message listener to be registered");
    }
    const sendResponse = vi.fn();

    const result = listener({ type: "OTHER_MESSAGE" }, {}, sendResponse);

    expect(result).toBe(false);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
