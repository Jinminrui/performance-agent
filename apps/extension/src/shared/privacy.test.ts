import { describe, expect, it } from "vitest";
import { buildUploadDisclosure, sanitizeUrl } from "./privacy";

describe("privacy helpers", () => {
  it("removes query and hash from urls", () => {
    expect(sanitizeUrl("https://example.com/products?token=secret#checkout")).toBe("https://example.com/products");
  });

  it("keeps localhost origins valid", () => {
    expect(sanitizeUrl("http://localhost:5173/dashboard?user=1")).toBe("http://localhost:5173/dashboard");
  });

  it("throws for invalid urls", () => {
    expect(() => sanitizeUrl("not-a-url")).toThrow();
  });

  it("states that screenshot and performance data will be uploaded", () => {
    const text = buildUploadDisclosure("https://example.com/products");
    expect(text).toContain("当前视口截图");
    expect(text).toContain("性能数据");
    expect(text).toContain("https://example.com/products");
  });
});
