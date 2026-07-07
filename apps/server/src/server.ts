import cors from "@fastify/cors";
import Fastify from "fastify";
import { nanoid } from "nanoid";
import { analyzeRequestSchema, chatRequestSchema, chatResponseSchema, reportSchema } from "@performance-agent/shared";
import type { AnalyzeRequest, Report } from "@performance-agent/shared";
import { analyzePerformance } from "./analysis/rules";
import { createMimoLlmClient, type LlmClient } from "./llm/client";
import { ReportStore } from "./reports/store";
import { answerQuestion, buildExecutiveSummary } from "./reports/summary";

export function buildServer(options: { llmClient?: LlmClient } = {}) {
  const app = Fastify({ logger: false });
  const store = new ReportStore();
  const llmClient = options.llmClient ?? createMimoLlmClient();

  app.register(cors, { origin: true });

  app.post("/api/reports", async (request, reply) => {
    const parsed = analyzeRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid analyze request", issues: parsed.error.issues });
    }

    const report = await createReport(parsed.data, llmClient);
    store.save({ report, input: parsed.data });
    return reply.code(201).send(reportSchema.parse(report));
  });

  app.get("/api/reports/:id", async (request, reply) => {
    const params = request.params as { id: string };
    const stored = store.get(params.id);
    if (!stored) return reply.code(404).send({ message: "Report not found" });
    return stored.report;
  });

  app.post("/api/reports/:id/chat", async (request, reply) => {
    const params = request.params as { id: string };
    const body = request.body as { question?: string } | undefined;
    const stored = store.get(params.id);
    if (!stored) return reply.code(404).send({ message: "Report not found" });
    const parsed = chatRequestSchema.safeParse({ reportId: params.id, question: body?.question });
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid chat request", issues: parsed.error.issues });
    }
    return chatResponseSchema.parse(await answerQuestion(stored.report, parsed.data.question, llmClient));
  });

  return app;
}

async function createReport(input: AnalyzeRequest, llmClient: LlmClient): Promise<Report> {
  const analysis = analyzePerformance(input);
  const createdAt = new Date().toISOString();
  const screenshotExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  return {
    id: `report_${nanoid(10)}`,
    score: analysis.score,
    confidence: analysis.confidence,
    pageTitle: input.page.title,
    pageUrl: input.page.sanitizedUrl,
    createdAt,
    executiveSummary: await buildExecutiveSummary(input, analysis.allIssues, llmClient),
    metrics: input.metrics,
    topIssues: analysis.topIssues,
    allIssues: analysis.allIssues,
    screenshotExpiresAt
  };
}

if (process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 8787);
  const server = buildServer();
  server.listen({ port, host: "127.0.0.1" }).catch((error) => {
    server.log.error(error);
    process.exit(1);
  });
}
