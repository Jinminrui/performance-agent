import type { AnalyzeRequest, Issue, Report } from "@performance-agent/shared";

type DraftReport = Pick<Report, "score" | "confidence" | "topIssues" | "allIssues">;

export function analyzePerformance(input: AnalyzeRequest): DraftReport {
  const issues: Issue[] = [];
  const metrics = input.metrics;

  if (metrics.lcpMs === null || metrics.fcpMs === null) {
    const missingPaintMetrics = [
      ...(metrics.fcpMs === null ? ["FCP 缺失。"] : []),
      ...(metrics.lcpMs === null ? ["LCP 缺失。"] : [])
    ];

    issues.push({
      id: "metrics_incomplete",
      title: "关键加载指标不完整",
      severity: "medium",
      impact: "当前报告无法完整判断首屏加载体验，结论置信度较低。",
      evidence: missingPaintMetrics,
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

  const cssBytes = sumByType(input, ["css"]);
  if (cssBytes > input.budget.cssTransferBytes) {
    issues.push({
      id: "css_budget_exceeded",
      title: "CSS 传输体积超过预算",
      severity: cssBytes > input.budget.cssTransferBytes * 1.5 ? "high" : "medium",
      impact: "过大的 CSS 会增加样式下载和解析成本，也会拖慢首屏渲染。",
      evidence: [`CSS 传输体积 ${formatBytes(cssBytes)}，高于预算 ${formatBytes(input.budget.cssTransferBytes)}。`],
      recommendation: "压缩和拆分样式表，移除未使用的 CSS，并延后非关键样式的加载。",
      estimatedGain: "减少首屏 CSS 通常能更早完成首屏样式计算与绘制。",
      ownerHint: "resource"
    });
  }

  if (metrics.totalTransferBytes > input.budget.totalTransferBytes) {
    issues.push({
      id: "total_budget_exceeded",
      title: "总传输体积超过预算",
      severity: metrics.totalTransferBytes > input.budget.totalTransferBytes * 1.5 ? "high" : "medium",
      impact: "整体资源体积过大，会拉长网络传输并挤占关键资源的加载机会。",
      evidence: [
        `总传输体积 ${formatBytes(metrics.totalTransferBytes)}，高于预算 ${formatBytes(input.budget.totalTransferBytes)}。`
      ],
      recommendation: "压缩总体资源体积，延后非关键资源，并检查是否存在重复或冗余下载。",
      estimatedGain: "整体资源更轻后，关键内容通常能更早进入可见状态。",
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
