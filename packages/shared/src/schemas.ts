import { z } from "zod";

export const ownerHintSchema = z.enum(["frontend", "backend", "resource", "unknown"]);
export const severitySchema = z.enum(["low", "medium", "high"]);
export const confidenceSchema = z.enum(["low", "medium", "high"]);

export const budgetSchema = z.object({
  lcpMs: z.number().positive(),
  fcpMs: z.number().positive(),
  ttfbMs: z.number().positive(),
  totalTransferBytes: z.number().positive(),
  jsTransferBytes: z.number().positive(),
  cssTransferBytes: z.number().positive(),
  imageTransferBytes: z.number().positive(),
  requestCount: z.number().int().positive()
});

export const defaultBudget = {
  lcpMs: 2500,
  fcpMs: 1800,
  ttfbMs: 800,
  totalTransferBytes: 2_000_000,
  jsTransferBytes: 500_000,
  cssTransferBytes: 200_000,
  imageTransferBytes: 1_000_000,
  requestCount: 80
} satisfies z.infer<typeof budgetSchema>;

export const pageInfoSchema = z.object({
  url: z.string().url(),
  sanitizedUrl: z.string().url(),
  origin: z.string().url(),
  title: z.string(),
  viewport: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }),
  userAgent: z.string(),
  capturedAt: z.string().datetime()
});

export const metricsSchema = z.object({
  ttfbMs: z.number().nonnegative().nullable(),
  fcpMs: z.number().nonnegative().nullable(),
  lcpMs: z.number().nonnegative().nullable(),
  domContentLoadedMs: z.number().nonnegative().nullable(),
  loadEventMs: z.number().nonnegative().nullable(),
  totalTransferBytes: z.number().nonnegative(),
  requestCount: z.number().int().nonnegative()
});

export const lcpEvidenceSchema = z.object({
  elementType: z.string(),
  textSnippet: z.string(),
  url: z.string().url().or(z.literal("")),
  renderTimeMs: z.number().nonnegative().nullable(),
  size: z.object({ width: z.number().nonnegative(), height: z.number().nonnegative() }),
  viewportRect: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number().nonnegative(),
    height: z.number().nonnegative()
  })
});

export const resourceEntrySchema = z.object({
  url: z.string().url(),
  sanitizedUrl: z.string().url(),
  type: z.string(),
  initiatorType: z.string(),
  startTimeMs: z.number().nonnegative(),
  durationMs: z.number().nonnegative(),
  transferSizeBytes: z.number().nonnegative(),
  encodedBodySizeBytes: z.number().nonnegative(),
  decodedBodySizeBytes: z.number().nonnegative()
});

export const screenshotSchema = z.object({
  mimeType: z.literal("image/png"),
  base64: z.string().min(1)
});

export const analyzeRequestSchema = z.object({
  page: pageInfoSchema,
  metrics: metricsSchema,
  lcp: lcpEvidenceSchema.nullable(),
  resources: z.array(resourceEntrySchema),
  budget: budgetSchema,
  screenshot: screenshotSchema
});

export const issueSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  severity: severitySchema,
  impact: z.string().min(1),
  evidence: z.array(z.string().min(1)).min(1),
  recommendation: z.string().min(1),
  estimatedGain: z.string().min(1),
  ownerHint: ownerHintSchema
});

export const reportSchema = z.object({
  id: z.string().min(1),
  score: z.number().int().min(0).max(100),
  confidence: confidenceSchema,
  pageTitle: z.string(),
  pageUrl: z.string().url(),
  createdAt: z.string().datetime(),
  executiveSummary: z.string().min(1),
  metrics: metricsSchema,
  topIssues: z.array(issueSchema).max(3),
  allIssues: z.array(issueSchema),
  screenshotExpiresAt: z.string().datetime()
});

export const chatRequestSchema = z.object({
  reportId: z.string().min(1),
  question: z.string().min(1).max(1000)
});

export const chatResponseSchema = z.object({
  answer: z.string().min(1),
  citedEvidence: z.array(z.string().min(1))
});

export type Budget = z.infer<typeof budgetSchema>;
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
export type Issue = z.infer<typeof issueSchema>;
export type Report = z.infer<typeof reportSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatResponse = z.infer<typeof chatResponseSchema>;
