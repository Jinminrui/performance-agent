import cors from "@fastify/cors";
import Fastify, { type FastifyServerOptions } from "fastify";
import { nanoid } from "nanoid";
import { analyzeRequestSchema, chatRequestSchema, chatResponseSchema, reportSchema } from "@performance-agent/shared";
import type { AnalyzeRequest, Report } from "@performance-agent/shared";
import { analyzePerformance } from "./analysis/rules";
import { loadEnvFiles } from "./env";
import { createMimoLlmClient, readMimoConfig, type LlmClient } from "./llm/client";
import { ReportStore } from "./reports/store";
import { answerQuestion, buildExecutiveSummary } from "./reports/summary";

type ServerLoggerOptions = NonNullable<FastifyServerOptions["logger"]>;

if (process.env.NODE_ENV !== "test") {
  loadEnvFiles();
}

type BuildServerOptions = {
  llmClient?: LlmClient;
  logger?: ServerLoggerOptions;
};

export function createServerLoggerOptions(env: NodeJS.ProcessEnv = process.env): ServerLoggerOptions {
  if (env.NODE_ENV === "test") {
    return false;
  }

  return {
    level: env.LOG_LEVEL ?? "info",
    transport: {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname"
      }
    },
    redact: {
      paths: ["req.headers.authorization", "req.headers.cookie", "LLM_API_KEY", "*.apiKey"],
      remove: true
    }
  };
}

export function buildServer(options: BuildServerOptions = {}) {
  const app = Fastify({ logger: options.logger ?? createServerLoggerOptions() });
  const store = new ReportStore();
  const llmClient = options.llmClient ?? createMimoLlmClient();

  app.register(cors, { origin: true });

  app.post("/api/reports", async (request, reply) => {
    const parsed = analyzeRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      request.log.warn({ issueCount: parsed.error.issues.length }, "invalid analyze request");
      return reply.code(400).send({ message: "Invalid analyze request", issues: parsed.error.issues });
    }

    const report = await createReport(parsed.data, llmClient);
    store.save({ report, input: parsed.data });
    request.log.info(
      {
        reportId: report.id,
        pageTitle: report.pageTitle,
        score: report.score,
        issueCount: report.allIssues.length
      },
      "report created"
    );
    return reply.code(201).send(reportSchema.parse(report));
  });

  app.get("/api/reports/:id", async (request, reply) => {
    const params = request.params as { id: string };
    const stored = store.get(params.id);
    if (!stored) {
      request.log.warn({ reportId: params.id }, "report not found");
      return reply.code(404).send({ message: "Report not found" });
    }
    return stored.report;
  });

  app.post("/api/reports/:id/chat", async (request, reply) => {
    const params = request.params as { id: string };
    const body = request.body as { question?: string } | undefined;
    const stored = store.get(params.id);
    if (!stored) {
      request.log.warn({ reportId: params.id }, "report not found");
      return reply.code(404).send({ message: "Report not found" });
    }
    const parsed = chatRequestSchema.safeParse({ reportId: params.id, question: body?.question });
    if (!parsed.success) {
      request.log.warn(
        { reportId: params.id, questionLength: typeof body?.question === "string" ? body.question.length : null },
        "invalid chat request"
      );
      return reply.code(400).send({ message: "Invalid chat request", issues: parsed.error.issues });
    }
    const answer = chatResponseSchema.parse(await answerQuestion(stored.report, parsed.data.question, llmClient));
    request.log.info({ reportId: params.id, questionLength: parsed.data.question.length }, "chat answered");
    return answer;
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
  const host = "127.0.0.1";
  const port = Number(process.env.PORT ?? 8787);
  const server = buildServer();
  server
    .listen({ port, host })
    .then(() => {
      server.log.info({ host, port, llmConfigured: readMimoConfig(process.env) !== null }, "server started");
    })
    .catch((error) => {
      server.log.error(error);
      process.exit(1);
    });
}
