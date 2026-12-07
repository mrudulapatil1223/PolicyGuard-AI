import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
const python =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
if (!existsSync(python))
  throw new Error("Run project setup to create .venv first.");
export default defineConfig({
  testDir: "tests/playwright",
  timeout: Number(process.env.PW_TIMEOUT_MS ?? 30000),
  workers: Number(process.env.PW_WORKERS ?? 2),
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:8765",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      (process.platform === "win32"
        ? ".\\.venv\\Scripts\\python.exe"
        : python) + " -m scripts.test_server",
    url: "http://127.0.0.1:8765/api/health",
    env: { APP_MODE: "demo" },
    reuseExistingServer: false,
    timeout: 30000,
  },
  reporter: [["line"], ["./reporters/playwright-reporter.ts"]],
  projects: [
    { name: "api", testMatch: "**/api/*.spec.ts" },
    {
      name: "chromium",
      testMatch: "**/ui/*.spec.ts",
      use: devices["Desktop Chrome"],
    },
    {
      name: "firefox",
      testMatch: "**/ui/*.spec.ts",
      use: devices["Desktop Firefox"],
    },
    {
      name: "webkit",
      testMatch: "**/ui/*.spec.ts",
      use: devices["Desktop Safari"],
    },
  ],
});
