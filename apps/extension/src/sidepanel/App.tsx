import { useState } from "react";
import type { ChatResponse, Report } from "@performance-agent/shared";
import { buildUploadDisclosure, sanitizeUrl } from "../shared/privacy";

type RuntimeResponse = { ok: true; report: Report } | { ok: false; message: string };
type ChatRuntimeResponse = { ok: true; answer: ChatResponse } | { ok: false; message: string };

export function App() {
  const [report, setReport] = useState<Report | null>(null);
  const [status, setStatus] = useState("准备分析当前标签页");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<ChatResponse | null>(null);

  async function analyze() {
    try {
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

      const response = (await chrome.runtime.sendMessage({
        type: "ANALYZE_CURRENT_TAB"
      })) as RuntimeResponse;

      if (response.ok) {
        setReport(response.report);
        setStatus("分析完成");
        return;
      }

      setStatus(response.message);
    } catch (error) {
      setStatus(getErrorMessage(error, "分析失败"));
    }
  }

  async function ask() {
    if (!report || question.trim().length === 0) {
      return;
    }

    try {
      setStatus("正在基于报告回答");

      const response = (await chrome.runtime.sendMessage({
        type: "ASK_REPORT_QUESTION",
        reportId: report.id,
        question: question.trim()
      })) as ChatRuntimeResponse;

      if (response.ok) {
        setAnswer(response.answer);
        setStatus("回答完成");
        return;
      }

      setStatus(response.message);
    } catch (error) {
      setStatus(getErrorMessage(error, "追问失败"));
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
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="例如：为什么首屏慢？"
            />
            <button onClick={ask}>提问</button>
            {answer ? (
              <div className="answer">
                <p>{answer.answer}</p>
                <ul>
                  {answer.citedEvidence.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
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
            <ul>
              {issue.evidence.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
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

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
