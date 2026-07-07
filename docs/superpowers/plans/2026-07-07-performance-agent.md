# 前端性能分析 Agent Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个 Chrome MV3 插件和云端 API 的端到端 MVP，让用户能对当前标签页执行一次加载性能分析，获得前三个优先问题、证据、建议、管理层摘要，并能基于报告追问。

**Architecture:** 使用 TypeScript monorepo。`packages/shared` 定义 Zod schema 和共享类型；`apps/server` 提供 Fastify API、规则分析、报告存储、OpenAI SDK LLM 适配层和追问接口；`apps/extension` 提供 Chrome Side Panel、Background Service Worker、Content Script、采集编排、预算配置和报告展示。插件端采集事实，云端规则引擎生成可信问题，LLM 适配层通过 OpenAI SDK 的 `baseURL`、`apiKey`、`model` 配置接入小米 MiMo 的 OpenAI-compatible 模型接口。

**Tech Stack:** pnpm workspace、TypeScript、Vite、React、Chrome Extension Manifest V3、Fastify、Zod、OpenAI TypeScript SDK、Vitest、Testing Library、Playwright Chromium extension smoke test。

---

## 范围检查

本规格包含插件端和云端服务两个子系统，但第一版的用户价值依赖端到端闭环：采集当前标签页、上传、分析、展示、追问。实施时按垂直切片推进，每个任务都产生可测试软件，不拆成两个独立计划。

## 文件结构

- Create: `package.json` - 根工作区脚本。
- Create: `pnpm-workspace.yaml` - pnpm workspace 配置。
- Create: `tsconfig.base.json` - 全仓 TypeScript 基础配置。
- Create: `.gitignore` - 忽略构建产物、依赖和本地环境文件。
- Create: `packages/shared/package.json` - 共享包配置。
- Create: `packages/shared/tsconfig.json` - 共享包 TypeScript 配置。
- Create: `packages/shared/src/schemas.ts` - 上传载荷、报告、预算、聊天的 Zod schema。
- Create: `packages/shared/src/index.ts` - 共享导出入口。
- Create: `packages/shared/src/schemas.test.ts` - schema 单测。
- Create: `apps/server/package.json` - Server 服务配置。
- Create: `apps/server/tsconfig.json` - Server TypeScript 配置。
- Create: `apps/server/src/analysis/rules.ts` - 确定性性能规则引擎。
- Create: `apps/server/src/analysis/rules.test.ts` - 规则引擎单测。
- Create: `apps/server/src/llm/client.ts` - OpenAI SDK 客户端和小米 MiMo 配置。
- Create: `apps/server/src/llm/client.test.ts` - LLM 客户端配置单测。
- Create: `apps/server/src/reports/store.ts` - 内存报告存储。
- Create: `apps/server/src/reports/summary.ts` - 报告摘要和追问回答生成。
- Create: `apps/server/src/server.ts` - Fastify API。
- Create: `apps/server/src/server.test.ts` - API 集成测试。
- Create: `apps/extension/package.json` - 插件配置。
- Create: `apps/extension/tsconfig.json` - 插件 TypeScript 配置。
- Create: `apps/extension/vite.config.ts` - 多入口插件构建。
- Create: `apps/extension/public/manifest.json` - Chrome MV3 manifest。
- Create: `apps/extension/src/test/setup.ts` - Vitest DOM matcher 配置。
- Create: `apps/extension/src/shared/config.ts` - 插件端配置。
- Create: `apps/extension/src/shared/privacy.ts` - URL 脱敏和上传确认文本。
- Create: `apps/extension/src/shared/privacy.test.ts` - 隐私处理单测。
- Create: `apps/extension/src/content/collector.ts` - Performance API 采集。
- Create: `apps/extension/src/content/index.ts` - Content Script 消息入口。
- Create: `apps/extension/src/background/apiClient.ts` - 云端 API 客户端。
- Create: `apps/extension/src/background/budgetStore.ts` - 本地预算存储。
- Create: `apps/extension/src/background/orchestrator.ts` - 一次分析任务编排。
- Create: `apps/extension/src/background/index.ts` - Background Service Worker 入口。
- Create: `apps/extension/src/sidepanel/App.tsx` - Side Panel UI。
- Create: `apps/extension/src/sidepanel/main.tsx` - Side Panel React 入口。
- Create: `apps/extension/src/sidepanel/styles.css` - Side Panel 样式。
- Create: `apps/extension/src/sidepanel/App.test.tsx` - 报告展示测试。
- Create: `apps/extension/test-pages/slow-page.html` - 本地手工测试页面。

## Task 1: 初始化 TypeScript Workspace

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `.gitignore`

- [ ] **Step 1: 创建根配置文件**

`package.json`:

```json
{
  "name": "performance-agent",
  "private": true,
  "packageManager": "pnpm@9.15.4",
  "scripts": {
    "build": "pnpm -r build",
    "test": "pnpm -r test",
    "typecheck": "pnpm -r typecheck",
    "dev:server": "pnpm --filter @performance-agent/server dev",
    "dev:extension": "pnpm --filter @performance-agent/extension dev"
  },
  "devDependencies": {
    "@types/node": "^22.10.5",
    "typescript": "^5.7.2",
    "vitest": "^2.1.8"
  }
}
```

`pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

`tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  }
}
```

`.gitignore`:

```gitignore
node_modules/
dist/
.env
.env.local
coverage/
*.log
.DS_Store
```

- [ ] **Step 2: 安装依赖**

Run: `pnpm install`

Expected: 生成 `pnpm-lock.yaml`，命令退出码为 0。

- [ ] **Step 3: 验证空 workspace 脚本**

Run: `pnpm typecheck`

Expected: 命令退出码为 0，pnpm 输出没有匹配包时不报错。

- [ ] **Step 4: Commit**

```bash
git add package.json pnpm-workspace.yaml tsconfig.base.json .gitignore pnpm-lock.yaml
git commit -m "chore: initialize typescript workspace"
```

## Task 2: 定义共享 Schema 和类型

**Files:**
- Create: `packages/shared/package.json`
- Create: `packages/shared/tsconfig.json`
- Create: `packages/shared/src/schemas.ts`
- Create: `packages/shared/src/index.ts`
- Create: `packages/shared/src/schemas.test.ts`

- [ ] **Step 1: 创建共享包配置**

`packages/shared/package.json`:

```json
{
  "name": "@performance-agent/shared",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "zod": "^3.24.1"
  }
}
```

`packages/shared/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true
  },
  "include": ["src"]
}
```

- [ ] **Step 2: 写失败测试**

`packages/shared/src/schemas.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { analyzeRequestSchema, defaultBudget, reportSchema } from "./schemas";

describe("shared schemas", () => {
  it("accepts a minimal analyze request with performance evidence", () => {
    const parsed = analyzeRequestSchema.parse({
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
        lcpMs: 3600,
        domContentLoadedMs: 2100,
        loadEventMs: 4200,
        totalTransferBytes: 1500000,
        requestCount: 42
      },
      lcp: {
        elementType: "img",
        textSnippet: "",
        url: "https://example.com/hero.jpg",
        renderTimeMs: 3600,
        size: { width: 920, height: 520 },
        viewportRect: { x: 120, y: 80, width: 920, height: 520 }
      },
      resources: [
        {
          url: "https://example.com/app.js",
          sanitizedUrl: "https://example.com/app.js",
          type: "script",
          initiatorType: "script",
          startTimeMs: 100,
          durationMs: 1200,
          transferSizeBytes: 520000,
          encodedBodySizeBytes: 520000,
          decodedBodySizeBytes: 980000
        }
      ],
      budget: defaultBudget,
      screenshot: {
        mimeType: "image/png",
        base64: "iVBORw0KGgo="
      }
    });

    expect(parsed.metrics.lcpMs).toBe(3600);
    expect(parsed.resources[0]?.sanitizedUrl).toBe("https://example.com/app.js");
  });

  it("requires reports to include three priority issues when available", () => {
    const parsed = reportSchema.parse({
      id: "report_1",
      score: 64,
      confidence: "high",
      pageTitle: "Products",
      pageUrl: "https://example.com/products",
      createdAt: "2026-07-07T06:01:00.000Z",
      executiveSummary: "页面首屏主要受 LCP 图片和 JS 体积影响，建议先优化图片和关键脚本。",
      metrics: {
        ttfbMs: 900,
        fcpMs: 1300,
        lcpMs: 3600,
        domContentLoadedMs: 2100,
        loadEventMs: 4200,
        totalTransferBytes: 1500000,
        requestCount: 42
      },
      topIssues: [
        {
          id: "lcp_slow",
          title: "LCP 超过预算",
          severity: "high",
          impact: "首屏最大内容出现较晚。",
          evidence: ["LCP 3600ms，高于预算 2500ms。"],
          recommendation: "优先优化 LCP 元素资源体积和加载优先级。",
          estimatedGain: "可能降低 500ms 以上 LCP。",
          ownerHint: "frontend"
        }
      ],
      allIssues: [],
      screenshotExpiresAt: "2026-07-14T06:01:00.000Z"
    });

    expect(parsed.topIssues[0]?.severity).toBe("high");
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm --filter @performance-agent/shared test`

Expected: FAIL，错误包含 `Cannot find module './schemas'`。

- [ ] **Step 4: 实现共享 schema**

`packages/shared/src/schemas.ts`:

```ts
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
```

`packages/shared/src/index.ts`:

```ts
export * from "./schemas";
```

- [ ] **Step 5: 运行测试和类型检查**

Run: `pnpm --filter @performance-agent/shared test && pnpm --filter @performance-agent/shared typecheck`

Expected: PASS，Vitest 2 tests passed，TypeScript 无错误。

- [ ] **Step 6: Commit**

```bash
git add packages/shared
git commit -m "feat: define shared performance schemas"
```

## Task 3: 实现云端规则分析引擎

**Files:**
- Create: `apps/server/package.json`
- Create: `apps/server/tsconfig.json`
- Create: `apps/server/src/analysis/rules.ts`
- Create: `apps/server/src/analysis/rules.test.ts`

- [ ] **Step 1: 创建 API 包配置**

`apps/server/package.json`:

```json
{
  "name": "@performance-agent/server",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsx watch src/server.ts",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@fastify/cors": "^10.0.2",
    "@performance-agent/shared": "workspace:*",
    "fastify": "^5.2.1",
    "nanoid": "^5.0.9",
    "openai": "^6.45.0",
    "tsx": "^4.19.2",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@types/node": "^22.10.5"
  }
}
```

`apps/server/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src"]
}
```

- [ ] **Step 2: 写规则引擎失败测试**

`apps/server/src/analysis/rules.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { defaultBudget, type AnalyzeRequest } from "@performance-agent/shared";
import { analyzePerformance } from "./rules";

const baseRequest: AnalyzeRequest = {
  page: {
    url: "https://example.com/products",
    sanitizedUrl: "https://example.com/products",
    origin: "https://example.com",
    title: "Products",
    viewport: { width: 1440, height: 900 },
    userAgent: "Chrome",
    capturedAt: "2026-07-07T06:00:00.000Z"
  },
  metrics: {
    ttfbMs: 900,
    fcpMs: 1500,
    lcpMs: 3900,
    domContentLoadedMs: 2200,
    loadEventMs: 4800,
    totalTransferBytes: 2_800_000,
    requestCount: 91
  },
  lcp: {
    elementType: "img",
    textSnippet: "",
    url: "https://example.com/hero.jpg",
    renderTimeMs: 3900,
    size: { width: 920, height: 520 },
    viewportRect: { x: 80, y: 120, width: 920, height: 520 }
  },
  resources: [
    {
      url: "https://example.com/hero.jpg",
      sanitizedUrl: "https://example.com/hero.jpg",
      type: "img",
      initiatorType: "img",
      startTimeMs: 700,
      durationMs: 1800,
      transferSizeBytes: 1_250_000,
      encodedBodySizeBytes: 1_250_000,
      decodedBodySizeBytes: 1_250_000
    },
    {
      url: "https://example.com/app.js",
      sanitizedUrl: "https://example.com/app.js",
      type: "script",
      initiatorType: "script",
      startTimeMs: 200,
      durationMs: 1300,
      transferSizeBytes: 620_000,
      encodedBodySizeBytes: 620_000,
      decodedBodySizeBytes: 1_500_000
    }
  ],
  budget: defaultBudget,
  screenshot: { mimeType: "image/png", base64: "iVBORw0KGgo=" }
};

describe("analyzePerformance", () => {
  it("prioritizes slow LCP and links evidence to the LCP resource", () => {
    const result = analyzePerformance(baseRequest);

    expect(result.score).toBeLessThan(80);
    expect(result.confidence).toBe("high");
    expect(result.topIssues[0]?.id).toBe("lcp_slow");
    expect(result.topIssues[0]?.evidence.join(" ")).toContain("3900ms");
    expect(result.topIssues[0]?.evidence.join(" ")).toContain("hero.jpg");
  });

  it("marks confidence low when key paint metrics are missing", () => {
    const result = analyzePerformance({
      ...baseRequest,
      metrics: { ...baseRequest.metrics, fcpMs: null, lcpMs: null }
    });

    expect(result.confidence).toBe("low");
    expect(result.topIssues[0]?.id).toBe("metrics_incomplete");
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm --filter @performance-agent/server test`

Expected: FAIL，错误包含 `Cannot find module './rules'`。

- [ ] **Step 4: 实现规则引擎**

`apps/server/src/analysis/rules.ts`:

```ts
import type { AnalyzeRequest, Issue, Report } from "@performance-agent/shared";

type DraftReport = Pick<Report, "score" | "confidence" | "topIssues" | "allIssues">;

export function analyzePerformance(input: AnalyzeRequest): DraftReport {
  const issues: Issue[] = [];
  const metrics = input.metrics;

  if (metrics.lcpMs === null || metrics.fcpMs === null) {
    issues.push({
      id: "metrics_incomplete",
      title: "关键加载指标不完整",
      severity: "medium",
      impact: "当前报告无法完整判断首屏加载体验，结论置信度较低。",
      evidence: ["FCP 或 LCP 缺失，通常是因为未从加载开始采集或页面生命周期受限。"],
      recommendation: "重新点击一键分析，并允许插件刷新当前页面后再采集。",
      estimatedGain: "重新采集不会直接优化性能，但能提高诊断可信度。",
      ownerHint: "unknown"
    });
  }

  if (metrics.lcpMs !== null && metrics.lcpMs > input.budget.lcpMs) {
    const lcpResource = findResourceByUrl(input, input.lcp?.url ?? "");
    issues.push({
      id: "lcp_slow",
      title: "LCP 超过预算",
      severity: metrics.lcpMs > input.budget.lcpMs * 1.5 ? "high" : "medium",
      impact: "首屏最大内容出现较晚，用户会更明显地感到页面加载慢。",
      evidence: [
        `LCP ${Math.round(metrics.lcpMs)}ms，高于预算 ${input.budget.lcpMs}ms。`,
        input.lcp?.url ? `LCP 元素资源：${input.lcp.url}。` : "本次采集未识别到 LCP 资源 URL。",
        lcpResource ? `该资源传输体积 ${formatBytes(lcpResource.transferSizeBytes)}，加载耗时 ${Math.round(lcpResource.durationMs)}ms。` : "资源列表中未匹配到 LCP 资源。"
      ],
      recommendation: "优先压缩 LCP 图片或关键内容资源，使用合适尺寸和现代图片格式，并确保 LCP 资源尽早发现和加载。",
      estimatedGain: "如果 LCP 资源是主要瓶颈，通常可降低 500ms 以上 LCP。",
      ownerHint: "frontend"
    });
  }

  if (metrics.ttfbMs !== null && metrics.ttfbMs > input.budget.ttfbMs) {
    issues.push({
      id: "ttfb_high",
      title: "TTFB 高于预算",
      severity: metrics.ttfbMs > input.budget.ttfbMs * 1.5 ? "high" : "medium",
      impact: "服务器首字节响应慢会推迟后续所有资源发现和渲染。",
      evidence: [`TTFB ${Math.round(metrics.ttfbMs)}ms，高于预算 ${input.budget.ttfbMs}ms。`],
      recommendation: "检查服务端渲染、接口聚合、缓存命中率和 CDN 回源路径。",
      estimatedGain: "降低 TTFB 会直接提前 FCP 和 LCP 的起点。",
      ownerHint: "backend"
    });
  }

  const scriptBytes = sumByType(input, ["script"]);
  if (scriptBytes > input.budget.jsTransferBytes) {
    issues.push({
      id: "js_budget_exceeded",
      title: "JavaScript 传输体积超过预算",
      severity: scriptBytes > input.budget.jsTransferBytes * 1.5 ? "high" : "medium",
      impact: "过大的 JS 会占用下载、解析和执行时间，延后首屏可见内容。",
      evidence: [`JS 传输体积 ${formatBytes(scriptBytes)}，高于预算 ${formatBytes(input.budget.jsTransferBytes)}。`],
      recommendation: "拆分首屏不需要的代码，延迟加载非关键模块，检查重复依赖和过大的第三方脚本。",
      estimatedGain: "减少首屏 JS 通常能改善 FCP 和 LCP 的稳定性。",
      ownerHint: "frontend"
    });
  }

  const imageBytes = sumByType(input, ["img", "image"]);
  if (imageBytes > input.budget.imageTransferBytes) {
    issues.push({
      id: "image_budget_exceeded",
      title: "图片传输体积超过预算",
      severity: imageBytes > input.budget.imageTransferBytes * 1.5 ? "high" : "medium",
      impact: "首屏图片过大会拖慢关键内容呈现，尤其影响 LCP。",
      evidence: [`图片传输体积 ${formatBytes(imageBytes)}，高于预算 ${formatBytes(input.budget.imageTransferBytes)}。`],
      recommendation: "为首屏图片生成合适尺寸，启用 WebP 或 AVIF，并避免加载视口外大图。",
      estimatedGain: "如果大图集中在首屏，压缩后 LCP 可明显提前。",
      ownerHint: "resource"
    });
  }

  if (metrics.requestCount > input.budget.requestCount) {
    issues.push({
      id: "request_count_high",
      title: "请求数量超过预算",
      severity: "medium",
      impact: "过多请求会增加排队和连接成本，也会让关键资源更难优先加载。",
      evidence: [`请求数 ${metrics.requestCount}，高于预算 ${input.budget.requestCount}。`],
      recommendation: "减少首屏非关键资源，合并小资源，延后加载分析脚本和非关键第三方资源。",
      estimatedGain: "减少首屏请求能降低网络竞争，改善关键资源加载顺序。",
      ownerHint: "frontend"
    });
  }

  const allIssues = sortIssues(issues);
  return {
    score: scoreFromIssues(allIssues),
    confidence: metrics.lcpMs === null || metrics.fcpMs === null ? "low" : "high",
    topIssues: allIssues.slice(0, 3),
    allIssues
  };
}

function findResourceByUrl(input: AnalyzeRequest, url: string) {
  if (!url) return undefined;
  return input.resources.find((resource) => resource.url === url || resource.sanitizedUrl === url);
}

function sumByType(input: AnalyzeRequest, types: string[]) {
  return input.resources
    .filter((resource) => types.includes(resource.type) || types.includes(resource.initiatorType))
    .reduce((total, resource) => total + resource.transferSizeBytes, 0);
}

function sortIssues(issues: Issue[]) {
  const weight = { high: 3, medium: 2, low: 1 };
  return [...issues].sort((a, b) => weight[b.severity] - weight[a.severity]);
}

function scoreFromIssues(issues: Issue[]) {
  const penalty = issues.reduce((total, issue) => {
    if (issue.severity === "high") return total + 18;
    if (issue.severity === "medium") return total + 10;
    return total + 4;
  }, 0);
  return Math.max(0, 100 - penalty);
}

function formatBytes(bytes: number) {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)}MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)}KB`;
  return `${bytes}B`;
}
```

- [ ] **Step 5: 运行规则测试**

Run: `pnpm --filter @performance-agent/server test -- src/analysis/rules.test.ts`

Expected: PASS，2 tests passed。

- [ ] **Step 6: Commit**

```bash
git add apps/server/package.json apps/server/tsconfig.json apps/server/src/analysis
git commit -m "feat: add deterministic performance rules"
```

## Task 4: 添加 OpenAI SDK MiMo LLM 适配层

**Files:**
- Create: `apps/server/src/llm/client.ts`
- Create: `apps/server/src/llm/client.test.ts`

- [ ] **Step 1: 写 LLM 客户端配置失败测试**

`apps/server/src/llm/client.test.ts`:

```ts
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @performance-agent/server test -- src/llm/client.test.ts`

Expected: FAIL，错误包含 `Cannot find module './client'`。

- [ ] **Step 3: 实现 OpenAI SDK MiMo 客户端**

`apps/server/src/llm/client.ts`:

```ts
import OpenAI from "openai";

export type MimoConfig = {
  baseURL: string;
  apiKey: string;
  model: string;
};

export type SummaryInput = {
  pageTitle: string;
  issueTitles: string[];
  evidence: string[];
};

export type ChatInput = {
  pageTitle: string;
  question: string;
  evidence: string[];
};

export type LlmClient = {
  generateExecutiveSummary(input: SummaryInput): Promise<string>;
  answerQuestion(input: ChatInput): Promise<string>;
};

export function readMimoConfig(env: NodeJS.ProcessEnv): MimoConfig | null {
  const baseURL = env.MIMO_BASE_URL;
  const apiKey = env.MIMO_API_KEY;
  const model = env.MIMO_MODEL;

  if (!baseURL || !apiKey || !model) return null;

  return { baseURL, apiKey, model };
}

export function createMimoLlmClient(env: NodeJS.ProcessEnv = process.env): LlmClient {
  const config = readMimoConfig(env);
  if (!config) return createDisabledLlmClient();

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL
  });

  return {
    async generateExecutiveSummary(input) {
      const text = await createChatText(client, config.model, [
        {
          role: "system",
          content: "你是前端加载性能分析助手。只基于给定证据生成中文管理层摘要，不要声称读取了源码。"
        },
        {
          role: "user",
          content: JSON.stringify({
            task: "生成 1 段管理层摘要，说明页面慢在哪里、影响和优先级。",
            pageTitle: input.pageTitle,
            issueTitles: input.issueTitles,
            evidence: input.evidence
          })
        }
      ]);
      return text;
    },

    async answerQuestion(input) {
      const text = await createChatText(client, config.model, [
        {
          role: "system",
          content: "你是前端加载性能诊断助手。只能基于给定证据回答；证据不足时说本次采集无法确认。"
        },
        {
          role: "user",
          content: JSON.stringify({
            question: input.question,
            pageTitle: input.pageTitle,
            evidence: input.evidence
          })
        }
      ]);
      return text;
    }
  };
}

function createDisabledLlmClient(): LlmClient {
  return {
    async generateExecutiveSummary(input) {
      const firstIssue = input.issueTitles[0] ?? "当前预算内未发现高优先级问题";
      return `${input.pageTitle} 的智能解读暂不可用。基于规则分析，当前最值得关注的是「${firstIssue}」。`;
    },
    async answerQuestion(input) {
      return `智能追问暂不可用。基于本次规则证据回答「${input.question}」：${input.evidence.join(" ") || "本次采集无法确认更多原因。"}`;
    }
  };
}

async function createChatText(client: OpenAI, model: string, messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]) {
  const completion = await client.chat.completions.create({
    model,
    messages,
    temperature: 0.2
  });

  return completion.choices[0]?.message.content?.trim() || "本次模型没有返回可用内容。";
}
```

- [ ] **Step 4: 运行 LLM 客户端测试和类型检查**

Run: `pnpm --filter @performance-agent/server test -- src/llm/client.test.ts && pnpm --filter @performance-agent/server typecheck`

Expected: PASS，LLM 客户端测试通过，TypeScript 无错误。

- [ ] **Step 5: Commit**

```bash
git add apps/server/src/llm apps/server/package.json
git commit -m "feat: add mimo llm client"
```

## Task 5: 实现报告 API 和内存存储

**Files:**
- Create: `apps/server/src/reports/store.ts`
- Create: `apps/server/src/reports/summary.ts`
- Create: `apps/server/src/server.ts`
- Create: `apps/server/src/server.test.ts`

- [ ] **Step 1: 写 API 失败测试**

`apps/server/src/server.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { defaultBudget } from "@performance-agent/shared";
import { buildServer } from "./server";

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
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @performance-agent/server test -- src/server.test.ts`

Expected: FAIL，错误包含 `Cannot find module './server'`。

- [ ] **Step 3: 实现报告存储**

`apps/server/src/reports/store.ts`:

```ts
import type { AnalyzeRequest, Report } from "@performance-agent/shared";

export type StoredReport = {
  report: Report;
  input: AnalyzeRequest;
};

export class ReportStore {
  private readonly reports = new Map<string, StoredReport>();

  save(storedReport: StoredReport) {
    this.reports.set(storedReport.report.id, storedReport);
  }

  get(reportId: string) {
    return this.reports.get(reportId);
  }
}
```

- [ ] **Step 4: 实现摘要和追问回答生成器**

`apps/server/src/reports/summary.ts`:

```ts
import type { AnalyzeRequest, ChatResponse, Issue, Report } from "@performance-agent/shared";
import type { LlmClient } from "../llm/client";

export async function buildExecutiveSummary(input: AnalyzeRequest, issues: Issue[], llmClient: LlmClient) {
  if (issues.length === 0) {
    return `${input.page.title} 的加载指标在当前预算内，建议继续保持资源体积和关键渲染路径稳定。`;
  }

  try {
    return await llmClient.generateExecutiveSummary({
      pageTitle: input.page.title,
      issueTitles: issues.slice(0, 3).map((issue) => issue.title),
      evidence: issues.flatMap((issue) => issue.evidence).slice(0, 8)
    });
  } catch {
    const first = issues[0];
    return `${input.page.title} 的智能解读暂不可用。基于规则分析，当前最值得关注的是「${first.title}」。`;
  }
}

export async function answerQuestion(report: Report, question: string, llmClient: LlmClient): Promise<ChatResponse> {
  const issue = report.topIssues[0] ?? report.allIssues[0];
  if (!issue) {
    return {
      answer: `基于本次报告，${report.pageTitle} 没有发现超过预算的加载性能问题。你的问题是「${question}」，建议先关注后续版本中的真实用户监控来判断长期趋势。`,
      citedEvidence: ["本次规则分析未产生性能问题。"]
    };
  }

  try {
    const evidence = issue.evidence;
    return {
      answer: await llmClient.answerQuestion({
        pageTitle: report.pageTitle,
        question,
        evidence
      }),
      citedEvidence: evidence
    };
  } catch {
    return {
      answer: `智能追问暂不可用。基于本次规则证据，最值得先看的问题是「${issue.title}」：${issue.evidence.join(" ")}`,
      citedEvidence: issue.evidence
    };
  }
}
```

摘要和追问生成器必须捕获 LLM 失败，并返回规则引擎降级文本。

- [ ] **Step 5: 实现 Fastify server**

`apps/server/src/server.ts`:

```ts
import cors from "@fastify/cors";
import Fastify from "fastify";
import { nanoid } from "nanoid";
import { analyzeRequestSchema, chatResponseSchema, reportSchema } from "@performance-agent/shared";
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
    const body = request.body as { question?: string };
    const stored = store.get(params.id);
    if (!stored) return reply.code(404).send({ message: "Report not found" });
    if (!body.question || body.question.trim().length === 0) {
      return reply.code(400).send({ message: "Question is required" });
    }
    return chatResponseSchema.parse(await answerQuestion(stored.report, body.question, llmClient));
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
```

- [ ] **Step 6: 运行 API 测试和类型检查**

Run: `pnpm --filter @performance-agent/server test && pnpm --filter @performance-agent/server typecheck`

Expected: PASS，API 测试全部通过，TypeScript 无错误。

- [ ] **Step 7: Commit**

```bash
git add apps/server/src/reports apps/server/src/server.ts apps/server/src/server.test.ts
git commit -m "feat: add report api"
```
## Task 6: 实现插件隐私处理和采集器

**Files:**
- Create: `apps/extension/package.json`
- Create: `apps/extension/tsconfig.json`
- Create: `apps/extension/vite.config.ts`
- Create: `apps/extension/public/manifest.json`
- Create: `apps/extension/src/test/setup.ts`
- Create: `apps/extension/src/shared/config.ts`
- Create: `apps/extension/src/shared/privacy.ts`
- Create: `apps/extension/src/shared/privacy.test.ts`
- Create: `apps/extension/src/content/collector.ts`
- Create: `apps/extension/src/content/index.ts`

- [ ] **Step 1: 创建插件包配置**

`apps/extension/package.json`:

```json
{
  "name": "@performance-agent/extension",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "vite build",
    "dev": "vite build --watch",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@performance-agent/shared": "workspace:*",
    "@vitejs/plugin-react": "^4.3.4",
    "vite": "^6.0.6",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.1.0",
    "@types/chrome": "^0.0.287",
    "@types/react": "^19.0.2",
    "@types/react-dom": "^19.0.2",
    "jsdom": "^25.0.1",
    "vitest": "^2.1.8"
  }
}
```

`apps/extension/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "jsx": "react-jsx",
    "types": ["chrome", "vitest/globals", "@testing-library/jest-dom"],
    "outDir": "dist"
  },
  "include": ["src", "vite.config.ts"]
}
```

`apps/extension/vite.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "src/test/setup.ts"
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sidepanel: "src/sidepanel/index.html",
        background: "src/background/index.ts",
        content: "src/content/index.ts"
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name].js",
        assetFileNames: "assets/[name][extname]"
      }
    }
  }
});
```

`apps/extension/src/test/setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
```

`apps/extension/public/manifest.json`:

```json
{
  "manifest_version": 3,
  "name": "Performance Agent",
  "version": "0.1.0",
  "description": "Analyze loading performance for the current tab.",
  "permissions": ["activeTab", "scripting", "storage", "tabs", "sidePanel"],
  "host_permissions": ["<all_urls>", "http://127.0.0.1:8787/*"],
  "background": { "service_worker": "background.js", "type": "module" },
  "content_scripts": [
    {
      "matches": ["http://*/*", "https://*/*"],
      "js": ["content.js"],
      "run_at": "document_start"
    }
  ],
  "side_panel": { "default_path": "sidepanel.html" },
  "action": { "default_title": "Performance Agent" }
}
```

`apps/extension/src/shared/config.ts`:

```ts
export const API_BASE_URL = "http://127.0.0.1:8787";
```

- [ ] **Step 2: 写隐私处理失败测试**

`apps/extension/src/shared/privacy.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildUploadDisclosure, sanitizeUrl } from "./privacy";

describe("privacy helpers", () => {
  it("removes query and hash from urls", () => {
    expect(sanitizeUrl("https://example.com/products?token=secret#checkout")).toBe("https://example.com/products");
  });

  it("keeps localhost origins valid", () => {
    expect(sanitizeUrl("http://localhost:5173/dashboard?user=1")).toBe("http://localhost:5173/dashboard");
  });

  it("states that screenshot and performance data will be uploaded", () => {
    const text = buildUploadDisclosure("https://example.com/products");
    expect(text).toContain("当前视口截图");
    expect(text).toContain("性能数据");
    expect(text).toContain("https://example.com/products");
  });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm --filter @performance-agent/extension test -- src/shared/privacy.test.ts`

Expected: FAIL，错误包含 `Cannot find module './privacy'`。

- [ ] **Step 4: 实现隐私处理**

`apps/extension/src/shared/privacy.ts`:

```ts
export function sanitizeUrl(rawUrl: string) {
  const url = new URL(rawUrl);
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function buildUploadDisclosure(sanitizedUrl: string) {
  return `将上传 ${sanitizedUrl} 的性能数据和当前视口截图到云端进行分析。登录后页面可能包含敏感信息，请确认当前页面适合上传。`;
}
```

- [ ] **Step 5: 实现 Performance API 采集器**

`apps/extension/src/content/collector.ts`:

```ts
import { defaultBudget, type AnalyzeRequest } from "@performance-agent/shared";
import { sanitizeUrl } from "../shared/privacy";

type CollectOptions = {
  screenshotBase64: string;
};

export function collectPerformanceSnapshot(options: CollectOptions): AnalyzeRequest {
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const paintEntries = performance.getEntriesByType("paint");
  const fcp = paintEntries.find((entry) => entry.name === "first-contentful-paint");
  const lcpEntry = findLatestLcpEntry();
  const url = window.location.href;
  const sanitizedUrl = sanitizeUrl(url);

  return {
    page: {
      url,
      sanitizedUrl,
      origin: window.location.origin,
      title: document.title,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      userAgent: navigator.userAgent,
      capturedAt: new Date().toISOString()
    },
    metrics: {
      ttfbMs: navigation ? navigation.responseStart - navigation.requestStart : null,
      fcpMs: fcp?.startTime ?? null,
      lcpMs: lcpEntry?.startTime ?? null,
      domContentLoadedMs: navigation ? navigation.domContentLoadedEventEnd : null,
      loadEventMs: navigation ? navigation.loadEventEnd : null,
      totalTransferBytes: resources.reduce((sum, resource) => sum + resource.transferSize, 0),
      requestCount: resources.length
    },
    lcp: lcpEntry ? buildLcpEvidence(lcpEntry) : null,
    resources: resources.map((resource) => ({
      url: resource.name,
      sanitizedUrl: sanitizeUrl(resource.name),
      type: inferResourceType(resource),
      initiatorType: resource.initiatorType,
      startTimeMs: resource.startTime,
      durationMs: resource.duration,
      transferSizeBytes: resource.transferSize,
      encodedBodySizeBytes: resource.encodedBodySize,
      decodedBodySizeBytes: resource.decodedBodySize
    })),
    budget: defaultBudget,
    screenshot: { mimeType: "image/png", base64: options.screenshotBase64 }
  };
}

function findLatestLcpEntry() {
  const entries = performance.getEntriesByType("largest-contentful-paint");
  return entries.at(-1) as (PerformanceEntry & { element?: Element; url?: string; size?: number }) | undefined;
}

function buildLcpEvidence(entry: PerformanceEntry & { element?: Element; url?: string }) {
  const element = entry.element;
  const rect = element?.getBoundingClientRect();
  return {
    elementType: element?.tagName.toLowerCase() ?? "unknown",
    textSnippet: element?.textContent?.trim().slice(0, 120) ?? "",
    url: entry.url ?? "",
    renderTimeMs: entry.startTime,
    size: { width: rect?.width ?? 0, height: rect?.height ?? 0 },
    viewportRect: {
      x: rect?.x ?? 0,
      y: rect?.y ?? 0,
      width: rect?.width ?? 0,
      height: rect?.height ?? 0
    }
  };
}

function inferResourceType(resource: PerformanceResourceTiming) {
  if (resource.initiatorType) return resource.initiatorType;
  if (resource.name.endsWith(".js")) return "script";
  if (resource.name.endsWith(".css")) return "css";
  if (/\.(png|jpg|jpeg|webp|avif|gif)$/i.test(resource.name)) return "img";
  return "other";
}
```

- [ ] **Step 6: 实现 Content Script 消息入口**

`apps/extension/src/content/index.ts`:

```ts
import { collectPerformanceSnapshot } from "./collector";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "COLLECT_PERFORMANCE") return false;

  try {
    const snapshot = collectPerformanceSnapshot({ screenshotBase64: message.screenshotBase64 });
    sendResponse({ ok: true, snapshot });
  } catch (error) {
    sendResponse({ ok: false, message: error instanceof Error ? error.message : "Unknown collection error" });
  }

  return true;
});
```

- [ ] **Step 7: 运行插件测试和类型检查**

Run: `pnpm --filter @performance-agent/extension test -- src/shared/privacy.test.ts && pnpm --filter @performance-agent/extension typecheck`

Expected: PASS，隐私测试通过，TypeScript 无错误。

- [ ] **Step 8: Commit**

```bash
git add apps/extension
git commit -m "feat: add extension privacy helpers and collector"
```

## Task 7: 实现插件 Background 编排和 API 客户端

**Files:**
- Create: `apps/extension/src/background/apiClient.ts`
- Create: `apps/extension/src/background/budgetStore.ts`
- Create: `apps/extension/src/background/orchestrator.ts`
- Create: `apps/extension/src/background/index.ts`

- [ ] **Step 1: 实现 API client**

`apps/extension/src/background/apiClient.ts`:

```ts
import { reportSchema, chatResponseSchema, type AnalyzeRequest, type ChatResponse, type Report } from "@performance-agent/shared";
import { API_BASE_URL } from "../shared/config";

export async function createReport(payload: AnalyzeRequest): Promise<Report> {
  const response = await fetch(`${API_BASE_URL}/api/reports`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error(`Create report failed with ${response.status}`);
  }

  return reportSchema.parse(await response.json());
}

export async function askReportQuestion(reportId: string, question: string): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE_URL}/api/reports/${reportId}/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question })
  });

  if (!response.ok) {
    throw new Error(`Chat failed with ${response.status}`);
  }

  return chatResponseSchema.parse(await response.json());
}
```

- [ ] **Step 2: 实现预算存储**

`apps/extension/src/background/budgetStore.ts`:

```ts
import { budgetSchema, defaultBudget, type Budget } from "@performance-agent/shared";

const STORAGE_KEY = "performance-agent-budget";

export async function getBudget(): Promise<Budget> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const parsed = budgetSchema.safeParse(result[STORAGE_KEY]);
  return parsed.success ? parsed.data : defaultBudget;
}

export async function saveBudget(budget: Budget): Promise<void> {
  const parsed = budgetSchema.parse(budget);
  await chrome.storage.local.set({ [STORAGE_KEY]: parsed });
}
```

- [ ] **Step 3: 实现采集编排器**

`apps/extension/src/background/orchestrator.ts`:

```ts
import type { AnalyzeRequest, Report } from "@performance-agent/shared";
import { createReport } from "./apiClient";
import { getBudget } from "./budgetStore";

type ContentResponse =
  | { ok: true; snapshot: AnalyzeRequest }
  | { ok: false; message: string };

export async function analyzeCurrentTab(tabId: number, windowId: number): Promise<Report> {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const screenshotBase64 = dataUrl.replace(/^data:image\/png;base64,/, "");

  const response = await chrome.tabs.sendMessage<ContentResponse>(tabId, {
    type: "COLLECT_PERFORMANCE",
    screenshotBase64
  });

  if (!response.ok) {
    throw new Error(response.message);
  }

  const budget = await getBudget();
  return createReport({ ...response.snapshot, budget });
}

export async function getActiveHttpTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.windowId || !tab.url) {
    throw new Error("No active tab found");
  }

  if (!tab.url.startsWith("http://") && !tab.url.startsWith("https://")) {
    throw new Error("This page cannot be analyzed");
  }

  return { tabId: tab.id, windowId: tab.windowId, url: tab.url, title: tab.title ?? "" };
}
```

- [ ] **Step 4: 实现 Background 入口**

`apps/extension/src/background/index.ts`:

```ts
import { askReportQuestion } from "./apiClient";
import { analyzeCurrentTab, getActiveHttpTab } from "./orchestrator";

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "ANALYZE_CURRENT_TAB") {
    void handleAnalyze(sendResponse);
    return true;
  }

  if (message?.type === "ASK_REPORT_QUESTION") {
    void askReportQuestion(message.reportId, message.question)
      .then((answer) => sendResponse({ ok: true, answer }))
      .catch((error) => sendResponse({ ok: false, message: error instanceof Error ? error.message : "Unknown chat error" }));
    return true;
  }

  return false;
});

async function handleAnalyze(sendResponse: (response: unknown) => void) {
  try {
    const tab = await getActiveHttpTab();
    const report = await analyzeCurrentTab(tab.tabId, tab.windowId);
    sendResponse({ ok: true, report });
  } catch (error) {
    sendResponse({ ok: false, message: error instanceof Error ? error.message : "Unknown analysis error" });
  }
}
```

- [ ] **Step 5: 运行类型检查**

Run: `pnpm --filter @performance-agent/extension typecheck`

Expected: PASS，TypeScript 无错误。

- [ ] **Step 6: Commit**

```bash
git add apps/extension/src/background
git commit -m "feat: orchestrate extension analysis flow"
```

## Task 8: 实现 Side Panel 报告 UI 和追问入口

**Files:**
- Create: `apps/extension/src/sidepanel/index.html`
- Create: `apps/extension/src/sidepanel/main.tsx`
- Create: `apps/extension/src/sidepanel/App.tsx`
- Create: `apps/extension/src/sidepanel/styles.css`
- Create: `apps/extension/src/sidepanel/App.test.tsx`

- [ ] **Step 1: 写 UI 失败测试**

`apps/extension/src/sidepanel/App.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReportView } from "./App";
import type { Report } from "@performance-agent/shared";

const report: Report = {
  id: "report_1",
  score: 72,
  confidence: "high",
  pageTitle: "Products",
  pageUrl: "https://example.com/products",
  createdAt: "2026-07-07T06:01:00.000Z",
  executiveSummary: "Products 的加载体验主要受 LCP 影响。",
  metrics: {
    ttfbMs: 900,
    fcpMs: 1300,
    lcpMs: 3900,
    domContentLoadedMs: 2100,
    loadEventMs: 4200,
    totalTransferBytes: 2_100_000,
    requestCount: 84
  },
  topIssues: [
    {
      id: "lcp_slow",
      title: "LCP 超过预算",
      severity: "high",
      impact: "首屏最大内容出现较晚。",
      evidence: ["LCP 3900ms，高于预算 2500ms。"],
      recommendation: "优化 LCP 图片。",
      estimatedGain: "可能降低 500ms 以上 LCP。",
      ownerHint: "frontend"
    }
  ],
  allIssues: [],
  screenshotExpiresAt: "2026-07-14T06:01:00.000Z"
};

describe("ReportView", () => {
  it("shows top issue, evidence, and executive summary", () => {
    render(<ReportView report={report} />);

    expect(screen.getByText("Products")).toBeInTheDocument();
    expect(screen.getByText("LCP 超过预算")).toBeInTheDocument();
    expect(screen.getByText("LCP 3900ms，高于预算 2500ms。")).toBeInTheDocument();
    expect(screen.getByText("Products 的加载体验主要受 LCP 影响。")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @performance-agent/extension test -- src/sidepanel/App.test.tsx`

Expected: FAIL，错误包含 `Cannot find module './App'`。

- [ ] **Step 3: 实现 Side Panel HTML 和入口**

`apps/extension/src/sidepanel/index.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Performance Agent</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

`apps/extension/src/sidepanel/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

- [ ] **Step 4: 实现报告 UI**

`apps/extension/src/sidepanel/App.tsx`:

```tsx
import { useState } from "react";
import type { ChatResponse, Report } from "@performance-agent/shared";
import { buildUploadDisclosure, sanitizeUrl } from "../shared/privacy";

type RuntimeResponse =
  | { ok: true; report: Report }
  | { ok: false; message: string };

type ChatRuntimeResponse =
  | { ok: true; answer: ChatResponse }
  | { ok: false; message: string };

export function App() {
  const [report, setReport] = useState<Report | null>(null);
  const [status, setStatus] = useState("准备分析当前标签页");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<ChatResponse | null>(null);

  async function analyze() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const tabUrl = tab?.url;
    if (!tabUrl || (!tabUrl.startsWith("http://") && !tabUrl.startsWith("https://"))) {
      setStatus("此页面不支持分析");
      return;
    }

    const confirmed = window.confirm(buildUploadDisclosure(sanitizeUrl(tabUrl)));
    if (!confirmed) {
      setStatus("已取消上传");
      return;
    }

    setStatus("正在采集并上传当前页面");
    setAnswer(null);
    const response = await chrome.runtime.sendMessage<RuntimeResponse>({ type: "ANALYZE_CURRENT_TAB" });
    if (response.ok) {
      setReport(response.report);
      setStatus("分析完成");
    } else {
      setStatus(response.message);
    }
  }

  async function ask() {
    if (!report || question.trim().length === 0) return;
    setStatus("正在基于报告回答");
    const response = await chrome.runtime.sendMessage<ChatRuntimeResponse>({
      type: "ASK_REPORT_QUESTION",
      reportId: report.id,
      question
    });
    if (response.ok) {
      setAnswer(response.answer);
      setStatus("回答完成");
    } else {
      setStatus(response.message);
    }
  }

  return (
    <main className="shell">
      <header className="header">
        <div>
          <h1>Performance Agent</h1>
          <p>{status}</p>
        </div>
        <button onClick={analyze}>一键分析</button>
      </header>

      {report ? (
        <>
          <ReportView report={report} />
          <section className="panel">
            <h2>追问</h2>
            <textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="例如：为什么首屏慢？" />
            <button onClick={ask}>提问</button>
            {answer ? (
              <div className="answer">
                <p>{answer.answer}</p>
                <ul>{answer.citedEvidence.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            ) : null}
          </section>
        </>
      ) : (
        <section className="empty">
          <p>点击一键分析后，将采集当前页面性能数据和当前视口截图并上传到云端。</p>
        </section>
      )}
    </main>
  );
}

export function ReportView({ report }: { report: Report }) {
  return (
    <section className="panel">
      <div className="scoreRow">
        <div>
          <h2>{report.pageTitle}</h2>
          <p>{report.pageUrl}</p>
        </div>
        <strong>{report.score}</strong>
      </div>
      <p className="summary">{report.executiveSummary}</p>
      <div className="metrics">
        <Metric label="LCP" value={formatMs(report.metrics.lcpMs)} />
        <Metric label="FCP" value={formatMs(report.metrics.fcpMs)} />
        <Metric label="TTFB" value={formatMs(report.metrics.ttfbMs)} />
        <Metric label="请求数" value={`${report.metrics.requestCount}`} />
      </div>
      <h3>最该先修的问题</h3>
      <ol className="issues">
        {report.topIssues.map((issue) => (
          <li key={issue.id}>
            <div className={`severity ${issue.severity}`}>{issue.severity}</div>
            <h4>{issue.title}</h4>
            <p>{issue.impact}</p>
            <ul>{issue.evidence.map((item) => <li key={item}>{item}</li>)}</ul>
            <p>{issue.recommendation}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function formatMs(value: number | null) {
  return value === null ? "缺失" : `${Math.round(value)}ms`;
}
```

- [ ] **Step 5: 实现样式**

`apps/extension/src/sidepanel/styles.css`:

```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #17202a;
  background: #f6f8fb;
}

button {
  border: 0;
  border-radius: 6px;
  padding: 10px 14px;
  color: #ffffff;
  background: #1769aa;
  font-weight: 700;
  cursor: pointer;
}

textarea {
  width: 100%;
  min-height: 84px;
  resize: vertical;
  border: 1px solid #c7d0dd;
  border-radius: 6px;
  padding: 10px;
  font: inherit;
}

.shell {
  min-width: 360px;
  padding: 16px;
}

.header {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.header h1,
.panel h2,
.panel h3,
.issues h4 {
  margin: 0;
}

.header p,
.scoreRow p,
.summary,
.issues p {
  margin: 6px 0 0;
  color: #5d6b7a;
}

.panel,
.empty {
  background: #ffffff;
  border: 1px solid #d8e0ea;
  border-radius: 8px;
  padding: 14px;
  margin-bottom: 14px;
}

.scoreRow {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.scoreRow > strong {
  font-size: 32px;
  color: #1769aa;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 14px 0;
}

.metrics div {
  border: 1px solid #e3e9f1;
  border-radius: 6px;
  padding: 10px;
  background: #f9fbfd;
}

.metrics span {
  display: block;
  color: #5d6b7a;
  font-size: 12px;
}

.issues {
  padding-left: 22px;
}

.issues li {
  margin-bottom: 14px;
}

.severity {
  display: inline-block;
  border-radius: 4px;
  padding: 2px 6px;
  margin-bottom: 6px;
  color: #ffffff;
  font-size: 12px;
}

.severity.high {
  background: #c2410c;
}

.severity.medium {
  background: #a16207;
}

.severity.low {
  background: #3f7f5f;
}

.answer {
  margin-top: 12px;
  padding: 12px;
  border-radius: 6px;
  background: #eef6ff;
}
```

- [ ] **Step 6: 运行 UI 测试和构建**

Run: `pnpm --filter @performance-agent/extension test -- src/sidepanel/App.test.tsx && pnpm --filter @performance-agent/extension build`

Expected: PASS，UI 测试通过，`apps/extension/dist` 生成 `sidepanel.html`、`background.js`、`content.js`。

- [ ] **Step 7: Commit**

```bash
git add apps/extension/src/sidepanel
git commit -m "feat: add side panel report ui"
```

## Task 9: 添加本地手工测试页面和端到端验证说明

**Files:**
- Create: `apps/extension/test-pages/slow-page.html`
- Modify: `package.json`

- [ ] **Step 1: 创建慢页面 fixture**

`apps/extension/test-pages/slow-page.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Slow Test Page</title>
    <style>
      body {
        margin: 0;
        font-family: system-ui, sans-serif;
        background: #f4f7fb;
      }

      main {
        padding: 40px;
      }

      img {
        width: min(900px, 100%);
        height: auto;
        display: block;
      }
    </style>
    <script>
      const start = performance.now();
      while (performance.now() - start < 350) {
        Math.sqrt(Math.random());
      }
    </script>
  </head>
  <body>
    <main>
      <h1>Slow Test Page</h1>
      <p>这个页面用于本地验证插件能采集当前标签页并生成性能报告。</p>
      <img src="https://picsum.photos/1200/700" alt="Large hero" />
    </main>
  </body>
</html>
```

- [ ] **Step 2: 增加手工测试脚本**

修改根 `package.json` 的 `scripts`，加入：

```json
{
  "serve:test-page": "npx http-server apps/extension/test-pages -p 5174"
}
```

修改后根 `package.json` 的 `scripts` 应包含：

```json
{
  "build": "pnpm -r build",
  "test": "pnpm -r test",
  "typecheck": "pnpm -r typecheck",
  "dev:server": "pnpm --filter @performance-agent/server dev",
  "dev:extension": "pnpm --filter @performance-agent/extension dev",
  "serve:test-page": "npx http-server apps/extension/test-pages -p 5174"
}
```

- [ ] **Step 3: 运行全量验证**

Run: `pnpm test && pnpm typecheck && pnpm build`

Expected: PASS，所有包测试、类型检查和构建通过。

- [ ] **Step 4: 手工端到端验证**

Run in terminal 1: `pnpm dev:server`

Expected: API 服务监听 `http://127.0.0.1:8787`。

Run in terminal 2: `pnpm dev:extension`

Expected: `apps/extension/dist` 持续构建成功。

Run in terminal 3: `pnpm serve:test-page`

Expected: 测试页可通过 `http://127.0.0.1:5174/slow-page.html` 打开。

Manual steps:

1. 在 Chrome 扩展管理页加载 `apps/extension/dist`。
2. 打开 `http://127.0.0.1:5174/slow-page.html`。
3. 点击 Performance Agent 图标打开 Side Panel。
4. 点击“一键分析”。
5. 验证报告出现页面标题、分数、LCP 或 JS 相关问题、证据、管理层摘要。
6. 在追问框输入“为什么首屏慢？”。
7. 验证回答引用报告证据。

- [ ] **Step 5: Commit**

```bash
git add package.json apps/extension/test-pages/slow-page.html
git commit -m "test: add local extension smoke page"
```

## Task 10: 最终检查

**Files:**
- Modify: no source files unless verification reveals a concrete failure.

- [ ] **Step 1: 检查规格覆盖**

确认以下规格点都已有实现任务：

- 当前标签页一键分析：Task 7、Task 8、Task 9。
- 上传结构化性能数据和当前视口截图：Task 6、Task 7。
- Web Vitals 默认预算和本地预算：Task 2、Task 7。
- 云端规则分析和报告生成：Task 3、Task 5。
- OpenAI SDK 接入小米 MiMo 模型：Task 4、Task 5。
- 前三优先问题、证据、建议、管理层摘要：Task 3、Task 4、Task 5、Task 8。
- Agent 追问且引用证据：Task 4、Task 5、Task 8。
- URL query 脱敏、不采集 Cookie/localStorage/请求头/响应体：Task 6。
- 页面不可分析、上传失败、云端失败的错误信息：Task 7、Task 8。
- 公开页面、登录后页面、localhost 当前标签页路径：Task 9 提供 localhost 路径，公开和登录后页面通过当前 tab 权限手工验证。

- [ ] **Step 2: 运行最终命令**

Run: `pnpm test && pnpm typecheck && pnpm build`

Expected: PASS，所有测试、类型检查和构建通过。

- [ ] **Step 3: 检查 git 状态**

Run: `git status --short`

Expected: 没有未提交文件。
