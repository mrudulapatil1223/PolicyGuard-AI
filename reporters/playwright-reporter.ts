import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import { mkdirSync, writeFileSync } from "node:fs";

export default class PolicyReporter implements Reporter {
  rows = new Map<string, object>();
  onTestEnd(test: TestCase, result: TestResult) {
    const id = test.title.match(/^(UI|API)-\d+/)?.[0];
    const status = {
      passed: "passed",
      failed: "failed",
      skipped: "skipped",
      timedOut: "error",
      interrupted: "error",
    }[result.status];
    this.rows.set(test.id, {
      id,
      name: test.title,
      category: id?.split("-")[0],
      framework: "Playwright",
      project: test.parent.project()?.name,
      status,
      duration: result.duration,
      reason: result.error?.message,
      evidence: result.attachments.filter((a) => a.path).map((a) => a.path),
    });
  }
  onEnd() {
    mkdirSync("reports", { recursive: true });
    writeFileSync(
      "reports/playwright.json",
      JSON.stringify([...this.rows.values()], null, 2),
    );
  }
}
