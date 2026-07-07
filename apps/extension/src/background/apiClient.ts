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

  return parseJsonResponse(response, reportSchema.parse, "Invalid create report response");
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

  return parseJsonResponse(response, chatResponseSchema.parse, "Invalid chat response");
}

async function parseJsonResponse<T>(response: Response, parser: (value: unknown) => T, errorMessage: string): Promise<T> {
  let json: unknown;

  try {
    json = await response.json();
  } catch {
    throw new Error(`${errorMessage}: invalid JSON`);
  }

  try {
    return parser(json);
  } catch {
    throw new Error(`${errorMessage}: invalid schema`);
  }
}
