import { describe, expect, it } from "vitest";
import { defaultBudget } from "@performance-agent/shared";
import { buildServer, createServerLoggerOptions } from "./server";
import type { LlmClient } from "./llm/client";

const payload = {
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
    lcpMs: 3900,
    domContentLoadedMs: 2100,
    loadEventMs: 4200,
    totalTransferBytes: 2_100_000,
    requestCount: 84
  },
  lcp: {
    elementType: "img",
    textSnippet: "",
    url: "https://example.com/hero.jpg",
    renderTimeMs: 3900,
    size: { width: 920, height: 520 },
    viewportRect: { x: 120, y: 80, width: 920, height: 520 }
  },
  resources: [],
  budget: defaultBudget,
  screenshot: { mimeType: "image/png", base64: "iVBORw0KGgo=" }
};

describe("server", () => {
  it("uses pino-pretty for default runtime logging", () => {
    expect(createServerLoggerOptions({ NODE_ENV: "development" })).toMatchObject({
      transport: {
        target: "pino-pretty"
      }
    });
  });

  it("logs key report creation fields without sensitive payload data", async () => {
    const logs: string[] = [];
    const stream = {
      write(chunk: string) {
        logs.push(chunk);
      }
    };
    const server = buildServer({
      logger: {
        level: "info",
        stream
      }
    });

    const create = await server.inject({ method: "POST", url: "/api/reports", payload });

    expect(create.statusCode).toBe(201);
    const output = logs.join("");
    expect(output).toContain("report created");
    expect(output).toContain("Products");
    expect(output).toContain("score");
    expect(output).not.toContain("iVBORw0KGgo=");
    expect(output).not.toContain("token=hidden");
    expect(output).not.toContain("LLM_API_KEY");

    await server.close();
  });

  it("creates a report and answers report-scoped questions", async () => {
    const server = buildServer();
    const create = await server.inject({ method: "POST", url: "/api/reports", payload });

    expect(create.statusCode).toBe(201);
    const report = create.json();
    expect(report.topIssues[0].id).toBe("lcp_slow");
    expect(report.executiveSummary).toContain("Products");

    const chat = await server.inject({
      method: "POST",
      url: `/api/reports/${report.id}/chat`,
      payload: { question: "为什么首屏慢？" }
    });

    expect(chat.statusCode).toBe(200);
    expect(chat.json().answer).toContain("LCP");
    expect(chat.json().citedEvidence.length).toBeGreaterThan(0);

    await server.close();
  });

  it("rejects invalid payloads", async () => {
    const server = buildServer();
    const response = await server.inject({ method: "POST", url: "/api/reports", payload: { bad: true } });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("Invalid analyze request");

    await server.close();
  });

  it("rejects missing chat body", async () => {
    const server = buildServer();
    const create = await server.inject({ method: "POST", url: "/api/reports", payload });
    const report = create.json();

    const response = await server.inject({ method: "POST", url: `/api/reports/${report.id}/chat` });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("Invalid chat request");

    await server.close();
  });

  it("rejects malformed chat body", async () => {
    const server = buildServer();
    const create = await server.inject({ method: "POST", url: "/api/reports", payload });
    const report = create.json();

    const response = await server.inject({
      method: "POST",
      url: `/api/reports/${report.id}/chat`,
      payload: { question: 123 }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("Invalid chat request");

    await server.close();
  });

  it("rejects overlong chat questions", async () => {
    const server = buildServer();
    const create = await server.inject({ method: "POST", url: "/api/reports", payload });
    const report = create.json();

    const response = await server.inject({
      method: "POST",
      url: `/api/reports/${report.id}/chat`,
      payload: { question: "a".repeat(1001) }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("Invalid chat request");

    await server.close();
  });

  it("falls back when LLM calls fail", async () => {
    const llmClient: LlmClient = {
      async generateExecutiveSummary() {
        throw new Error("LLM unavailable");
      },
      async answerQuestion() {
        throw new Error("LLM unavailable");
      }
    };
    const server = buildServer({ llmClient });
    const create = await server.inject({ method: "POST", url: "/api/reports", payload });

    expect(create.statusCode).toBe(201);
    const report = create.json();
    expect(report.executiveSummary).toContain("智能解读暂不可用");

    const chat = await server.inject({
      method: "POST",
      url: `/api/reports/${report.id}/chat`,
      payload: { question: "为什么首屏慢？" }
    });

    expect(chat.statusCode).toBe(200);
    expect(chat.json().answer).toContain("智能追问暂不可用");

    await server.close();
  });
});
