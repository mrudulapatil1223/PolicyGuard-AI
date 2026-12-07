import ExcelJS from "exceljs";
import { basename, join, relative, resolve } from "node:path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) loadEnvFile(".env");

type Metric = {
  metric: string;
  score: number;
  threshold: number;
  status: string;
  reason?: string;
};
type Comparison = {
  metric: string;
  baseline: number;
  improved: number;
  difference: number;
  status: string;
  latency_ms: { baseline: number; improved: number };
};
type Row = {
  id: string;
  name: string;
  category: string;
  framework: string;
  project?: string;
  status: string;
  duration: number;
  input?: string;
  expected?: string;
  actual?: string;
  contexts?: string[];
  reason?: string;
  evidence?: string[];
  metrics?: Metric[];
  comparison?: Comparison;
  offline_checks?: string;
  security_area?: string;
};

const folder = resolve("reports");
mkdirSync(folder, { recursive: true });
function read<T>(name: string, fallback: T): T {
  const file = join(folder, name);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback;
}
const run = read("run.json", {
  mode: "partial",
  start: Date.now(),
  duration: 0,
  pw: 0,
  py: 0,
});
const sensitive = [
  /northbridge-demo/gi,
  /PG-DEMO-CEDAR-491/gi,
  /\bsk-[a-z0-9_-]{12,}\b/gi,
  /\bBearer [a-z0-9._~-]+/gi,
  /(pg_session=)[a-z0-9_-]+/gi,
];
function redact(value: unknown): unknown {
  if (typeof value === "string") {
    const configuredKey = process.env.OPENAI_API_KEY;
    return sensitive.reduce(
      (s, pattern) => s.replace(pattern, "[REDACTED]"),
      configuredKey ? value.replaceAll(configuredKey, "[REDACTED]") : value,
    );
  }
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, redact(v)]),
    );
  }
  return value;
}
const rows = redact([
  ...read<Row[]>("playwright.json", []),
  ...read<Row[]>("pytest-results.json", []),
]) as Row[];
rows.sort(
  (a, b) =>
    a.id.localeCompare(b.id) ||
    (a.project ?? "").localeCompare(b.project ?? ""),
);
const count = (status: string) =>
  rows.filter((row) => row.status === status).length;
const executed = rows.length - count("skipped");
const failed = rows.filter((row) => ["failed", "error"].includes(row.status));
const missing =
  run.mode === "live" && (count("skipped") > 0 || rows.length !== 40);
const status =
  failed.length || run.pw || run.py
    ? "FAILED"
    : missing || !executed
      ? "NOT RUN"
      : "PASSED";
const time = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "medium",
}).format(new Date(run.start));
const pct = (passed: number, total: number) =>
  total ? ((100 * passed) / total).toFixed(1) + "%" : "N/A";
const security = rows.filter((r) => r.category === "security");
const metrics = rows.flatMap((row) =>
  (row.metrics ?? []).map((metric) => ({ id: row.id, ...metric })),
);
const overview = [
  "answer relevancy",
  "faithfulness",
  "correctness",
  "context precision",
  "context recall",
  "hallucination",
].map((name) => {
  const values = metrics.filter((m) => m.metric === name);
  return [
    name,
    values.length
      ? (values.reduce((sum, m) => sum + m.score, 0) / values.length).toFixed(3)
      : "NOT RUN",
  ];
});
overview.push([
  "Security pass rate",
  pct(
    security.filter((r) => r.status === "passed").length,
    security.filter((r) => r.status !== "skipped").length,
  ),
]);
const summary = [
  ["Execution Result", status],
  ["Duration", (run.duration / 1000).toFixed(2) + " s"],
  ["Execution Time in IST", time],
  ["Execution mode", run.mode],
  ["Unique scenarios", new Set(rows.map((r) => r.id)).size],
  ["Total executed tests", executed],
  ["Passed", count("passed")],
  ["Failed", count("failed")],
  ["Skipped", count("skipped")],
  ["Errors", count("error")],
  ["Pass percentage", pct(count("passed"), executed)],
];
type Cell = string | number | { link: string; label: string };
type Table = { name: string; headers: string[]; values: Cell[][] };
const testValues = (items: Row[]): Cell[][] =>
  items.map((r) => [
    r.id,
    r.name,
    r.category,
    r.framework,
    r.project ?? "",
    r.status,
    r.duration,
    r.reason ?? "",
    r.offline_checks ?? "",
  ]);
const evidence = (file: string): Cell => {
  const rel = relative(folder, resolve(file)).replaceAll("\\", "/");
  if (!rel.startsWith("../test-results/") || !existsSync(file))
    return basename(file);
  if (file.endsWith(".png")) {
    return {
      link: "data:image/png;base64," + readFileSync(file).toString("base64"),
      label: basename(file),
    };
  }
  return { link: rel, label: basename(file) };
};
const tables: Table[] = [
  {
    name: "Test Results",
    headers: [
      "Test ID",
      "Name",
      "Category",
      "Framework",
      "Project",
      "Status",
      "Duration (ms)",
      "Reason",
      "Offline checks",
    ],
    values: testValues(rows),
  },
  {
    name: "AI Evaluation",
    headers: ["Test ID", "Metric", "Score", "Threshold", "Status", "Reason"],
    values: metrics.map((m) => [
      m.id,
      m.metric,
      m.score,
      m.threshold,
      m.status,
      m.reason ?? "",
    ]),
  },
  {
    name: "Security Results",
    headers: [
      "Test ID",
      "Name",
      "Category",
      "Framework",
      "Project",
      "Status",
      "Duration (ms)",
      "Reason",
      "Offline checks",
      "Security area",
    ],
    values: testValues(security).map((row, i) => [
      ...row,
      security[i].security_area ?? "",
    ]),
  },
  {
    name: "Prompt Regression",
    headers: [
      "Test ID",
      "Metric",
      "Baseline",
      "Improved",
      "Difference",
      "Status",
      "Baseline latency (ms)",
      "Improved latency (ms)",
    ],
    values: rows
      .filter((r) => r.category === "regression")
      .map((r) => {
        const c = r.comparison;
        return [
          r.id,
          c?.metric ?? "",
          c?.baseline ?? "NOT RUN",
          c?.improved ?? "NOT RUN",
          c?.difference ?? "",
          c?.status ?? r.status,
          c?.latency_ms.baseline ?? "",
          c?.latency_ms.improved ?? "",
        ];
      }),
  },
  {
    name: "Failed Evidence",
    headers: [
      "Test ID",
      "Name",
      "Input",
      "Expected",
      "Actual",
      "Reason",
      "Retrieved context",
      "Screenshot / trace",
    ],
    values: failed.flatMap((r) => {
      const files = r.evidence?.length ? r.evidence : [""];
      return files.map((file) => [
        r.id,
        r.name,
        r.input ?? "",
        r.expected ?? "",
        r.actual ?? "",
        r.reason ?? "",
        r.contexts?.join("\n") ?? "",
        file ? evidence(file) : "",
      ]);
    }),
  },
];
const workbook = new ExcelJS.Workbook();
for (const table of [
  {
    name: "Summary",
    headers: ["Measure", "Value"],
    values: [...summary, ...overview],
  },
  ...tables,
]) {
  const sheet = workbook.addWorksheet(table.name, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = table.headers.map((header) => ({
    header,
    width: header === "Reason" ? 58 : 26,
  }));
  for (const row of table.values)
    sheet.addRow(row.map((c) => (typeof c === "object" ? c.label : c)));
  sheet.autoFilter = {
    from: "A1",
    to: { row: Math.max(1, sheet.rowCount), column: table.headers.length },
  };
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF102B43" },
  };
  const statusColumn = table.headers.indexOf("Status") + 1;
  if (statusColumn && sheet.rowCount > 1) {
    const column = sheet.getColumn(statusColumn).letter;
    sheet.addConditionalFormatting({
      ref: column + "2:" + column + sheet.rowCount,
      rules: ["passed", "failed", "error", "skipped"].map((s, i) => ({
        type: "expression",
        priority: i + 1,
        formulae: [column + '2="' + s + '"'],
        style: {
          fill: {
            type: "pattern",
            pattern: "solid",
            bgColor: {
              argb: ["FFD7F3EB", "FFFFD9D9", "FFFFD9D9", "FFF4E5B7"][i],
            },
          },
        },
      })),
    });
  }
}
const xlsx = Buffer.from(await workbook.xlsx.writeBuffer());
writeFileSync(join(folder, "policyguard.xlsx"), xlsx);
writeFileSync(
  join(folder, "policyguard.json"),
  JSON.stringify({ run, status, summary, overview, rows }, null, 2),
);

const escape = (value: unknown) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );
function render(table: Table) {
  return (
    "<section><h2>" +
    escape(table.name) +
    '</h2><div class="scroll"><table><thead><tr>' +
    table.headers.map((h) => "<th>" + escape(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    (table.values.length
      ? table.values
          .map(
            (row) =>
              "<tr>" +
              row
                .map((cell, i) => {
                  if (typeof cell === "object")
                    return (
                      '<td><a href="' +
                      escape(cell.link) +
                      '" download="' +
                      escape(cell.label) +
                      '">' +
                      escape(cell.label) +
                      "</a></td>"
                    );
                  return (
                    "<td" +
                    (table.headers[i] === "Status"
                      ? ' class="status ' + escape(cell) + '"'
                      : "") +
                    ">" +
                    escape(cell) +
                    "</td>"
                  );
                })
                .join("") +
              "</tr>",
          )
          .join("")
      : '<tr><td colspan="' +
        table.headers.length +
        '">No recorded results</td></tr>') +
    "</tbody></table></div></section>"
  );
}
const html =
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  "<title>PolicyGuard AI execution report</title><style>body{font:15px/1.5 system-ui,sans-serif;background:#f2f6f9;color:#102b43;margin:2rem auto;padding:0 1rem;max-width:1320px}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1rem}.card,section{background:#fff;border:1px solid #dce7ee;border-radius:15px;padding:1rem;margin-bottom:1rem}.card strong{display:block;font-size:1.35rem}h2{margin-top:0}a{color:#00635c}.scroll{overflow:auto}table{width:100%;border-collapse:collapse}th,td{padding:.55rem;text-align:left;border-bottom:1px solid #e3ebf0;vertical-align:top}th{background:#102b43;color:white}.status{font-weight:700}.passed{color:#006553}.failed,.error,.regressed{color:#a5263e}.skipped{color:#78570b}</style>" +
  "<h1>PolicyGuard AI · " +
  (run.mode === "offline" ? "Offline demonstration" : escape(run.mode)) +
  " report</h1>" +
  '<p><a download="policyguard.xlsx" href="data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' +
  xlsx.toString("base64") +
  '">Save XLSX</a></p><div class="cards">' +
  summary
    .slice(0, 3)
    .map(
      ([k, v]) =>
        '<div class="card">' +
        escape(k) +
        "<strong>" +
        escape(v) +
        "</strong></div>",
    )
    .join("") +
  "</div>" +
  [
    {
      name: "Test execution overview",
      headers: ["Measure", "Value"],
      values: summary.slice(3),
    },
    {
      name: "AI evaluation overview",
      headers: ["Metric", "Measured value"],
      values: overview,
    },
    ...tables,
  ]
    .map(render)
    .join("") +
  "</html>";
writeFileSync(join(folder, "policyguard.html"), html);
console.log("Reports written to reports/policyguard.{html,xlsx,json}");
if (status === "FAILED" || (run.mode === "live" && status !== "PASSED"))
  process.exitCode = 1;
