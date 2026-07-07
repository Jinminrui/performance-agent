import { describe, expect, it } from "vitest";
import { createMimoLlmClient, readMimoConfig } from "./client";

const completeEnv = {
  MIMO_BASE_URL: "http://127.0.0.1:9/v1",
  MIMO_API_KEY: "test-key",
  MIMO_MODEL: "mimo-agent"
};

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

  it("calls OpenAI-compatible chat completion for executive summary", async () => {
    const requests: unknown[] = [];
    const client = createMimoLlmClient(completeEnv, {
      openAI: createFakeOpenAI(requests, "摘要文本")
    });

    const summary = await client.generateExecutiveSummary({
      pageTitle: "Products",
      issueTitles: ["LCP 超过预算"],
      evidence: ["LCP 3900ms，高于预算 2500ms。"]
    });

    expect(summary).toBe("摘要文本");
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      model: "mimo-agent",
      temperature: 0.2
    });

    const request = requests[0] as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(request.messages[0]).toMatchObject({
      role: "system",
      content: expect.stringContaining("只基于给定证据")
    });
    expect(request.messages[0].content).toContain("不要声称读取了源码");
    expect(request.messages[1].content).toContain("Products");
    expect(request.messages[1].content).toContain("LCP 3900ms，高于预算 2500ms。");
  });

  it("calls OpenAI-compatible chat completion for follow-up questions", async () => {
    const requests: unknown[] = [];
    const client = createMimoLlmClient(completeEnv, {
      openAI: createFakeOpenAI(requests, "追问回答")
    });

    const answer = await client.answerQuestion({
      pageTitle: "Checkout",
      question: "为什么 LCP 偏高？",
      evidence: ["主图片请求耗时 2100ms。"]
    });

    expect(answer).toBe("追问回答");
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      model: "mimo-agent",
      temperature: 0.2
    });

    const request = requests[0] as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(request.messages[0]).toMatchObject({
      role: "system",
      content: expect.stringContaining("只能基于给定证据回答")
    });
    expect(request.messages[0].content).toContain("本次采集无法确认");
    expect(request.messages[1].content).toContain("为什么 LCP 偏高？");
    expect(request.messages[1].content).toContain("主图片请求耗时 2100ms。");
  });
});

function createFakeOpenAI(requests: unknown[], content: string) {
  return {
    chat: {
      completions: {
        async create(request: unknown) {
          requests.push(request);
          return {
            choices: [{ message: { content } }]
          };
        }
      }
    }
  };
}
