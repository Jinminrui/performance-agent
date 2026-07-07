import { describe, expect, it } from "vitest";
import { createMimoLlmClient, readMimoConfig } from "./client";

describe("mimo llm client", () => {
  it("reads OpenAI-compatible MiMo configuration from env", () => {
    const config = readMimoConfig({
      MIMO_BASE_URL: "https://api.mimo.example/v1",
      MIMO_API_KEY: "test-key",
      MIMO_MODEL: "mimo-agent"
    });

    expect(config).toEqual({
      baseURL: "https://api.mimo.example/v1",
      apiKey: "test-key",
      model: "mimo-agent"
    });
  });

  it("returns a disabled client when config is incomplete", async () => {
    const client = createMimoLlmClient({});
    const summary = await client.generateExecutiveSummary({
      pageTitle: "Products",
      issueTitles: ["LCP 超过预算"],
      evidence: ["LCP 3900ms，高于预算 2500ms。"]
    });

    expect(summary).toContain("Products");
    expect(summary).toContain("智能解读暂不可用");
  });
});
