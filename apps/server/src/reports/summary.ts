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
    const first = issues[0]!;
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
