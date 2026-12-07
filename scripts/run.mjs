import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) loadEnvFile(".env");
const python =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
const [command, ...args] = process.argv.slice(2);
function run(program, params, env = {}) {
  const result = spawnSync(program, params, {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
  if (result.error) console.error(result.error.message);
  return result.status ?? 1;
}
if (!existsSync(python)) {
  console.error(
    "Create the project virtual environment before running this command.",
  );
  process.exit(1);
}
if (command === "app") {
  process.exit(
    run(python, [
      "-m",
      "uvicorn",
      "app.main:app",
      "--host",
      "127.0.0.1",
      "--port",
      process.env.APP_PORT ?? "8000",
    ]),
  );
}
if (["offline", "live"].includes(command)) {
  const start = Date.now();
  mkdirSync("reports", { recursive: true });
  for (const file of readdirSync("reports")) {
    if (/^(pytest-|playwright\.)/.test(file)) unlinkSync(join("reports", file));
  }
  const live = command === "live";
  const env = live
    ? { APP_MODE: "live", PG_SUITE: "live" }
    : { APP_MODE: "demo", PG_SUITE: "offline" };
  const pw = live
    ? 0
    : run(
        process.execPath,
        ["node_modules/@playwright/test/cli.js", "test"],
        env,
      );
  const py = run(python, ["-m", "pytest"], env);
  writeFileSync(
    "reports/run.json",
    JSON.stringify({
      mode: command,
      start,
      duration: Date.now() - start,
      pw,
      py,
    }),
  );
  const report = run(process.execPath, ["reporters/report.ts"], env);
  process.exit(pw || py || report);
}
process.exit(run(python, [command, ...args]));
