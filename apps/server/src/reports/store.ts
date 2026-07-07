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
