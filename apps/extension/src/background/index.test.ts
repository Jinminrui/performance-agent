import { beforeEach, describe, expect, it, vi } from "vitest";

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
});
