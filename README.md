# PolicyGuard AI

[![Functional CI status](https://github.com/mrudulapatil1223/PolicyGuard-AI/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mrudulapatil1223/PolicyGuard-AI/actions/workflows/ci.yml)

Enterprise LLM Quality, Security & RAG Automation Framework. An independent automation engineering portfolio project for the fictional Northbridge Digital Solutions.

Employees need current, authorized answers about workplace policies. This demo exercises policy freshness, retrieval permissions and answer quality with fictional documents and synthetic demo accounts. The application includes a policy library, cited chat, session history, response latency, loading states and clear conversation controls.

## Architecture

```mermaid
flowchart LR
  UI[Browser UI] --> API[FastAPI and Pydantic]
  PW[Playwright TypeScript] --> API
  API --> ACL[Session authorization]
  ACL --> Demo[Deterministic policy matching]
  ACL --> Live[Embeddings and ChromaDB]
  Live --> LLM[Ollama or OpenAI-compatible generation]
  API --> PY[Pytest, DeepEval, Ragas and PromptShield]
  PW --> Reports[JSON, HTML and ExcelJS]
  PY --> Reports
```

FastAPI and Uvicorn serve a responsive HTML/CSS/JavaScript application. Python handles policy metadata and providers. Playwright drives browser and HTTP tests through reusable fixtures and page objects. Pytest records retrieval, answer quality, security and prompt comparisons. The reporter combines the two result streams using stable IDs and applies the run gates.

The backend reads the role from an HTTP-only session cookie. The demo selects active authorized paragraphs with deterministic matching. Live mode embeds authorized paragraphs, queries a role-specific ChromaDB collection, filters metadata, and passes the actual retrieved passages to the generator. The response includes citations and those same passages for evaluations. Superseded documents appear in the authorized library and remain outside retrieval.

## Windows setup

Requires Node.js 22.18+ (verified with 26.14.0), npm, Git and Python 3.12. If Python is missing, install the 64-bit Python 3.12 release available to your Windows account. For a per-user installer, select **Add python.exe to PATH**, choose **Install Now**, and reopen PowerShell. The Windows Python launcher is optional. The setup script also recognizes a workspace-local `.python/python.exe`.

```powershell
npm.cmd run setup
npm.cmd run app:start
```

The default setup creates an offline `.venv` and checks Playwright's browser cache. Open [the local application](http://127.0.0.1:8000). Sign in as `employee` or `manager` with the public synthetic password `northbridge-demo`. This demo uses one-hour, in-memory sessions and local HTTP. Production authentication, TLS and persistent chat storage are outside its scope.

## Linux setup

On a supported Linux distribution, install Node.js 22.18 or later and Python 3.12. From the repository root, use the same offline setup as Functional CI.

```bash
npm ci --no-audit --no-fund
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npx playwright install --with-deps
npm run test:offline
```

Run `npm run app:start` to open the demo locally. Install `requirements-live.txt` into the same environment if you plan to configure a live provider.

## Tests and reports

| Command                                               | Coverage                                                                                                        |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm.cmd run test:offline`                            | Chromium, Firefox, WebKit, API and deterministic PromptShield checks. Records live skips and generates reports. |
| `npm.cmd run test:ui`                                 | Ten UI scenarios across three browsers.                                                                         |
| `npm.cmd run test:api`                                | Ten API scenarios.                                                                                              |
| `npm.cmd run test:headed`                             | Chromium UI with a visible window.                                                                              |
| `npm.cmd run test:security`                           | Fifteen PromptShield scenarios.                                                                                 |
| `npm.cmd run test:deepeval`                           | Ten LLM cases.                                                                                                  |
| `npm.cmd run test:ragas`                              | Ten RAG cases with document checks and live semantic evaluation.                                                |
| `npm.cmd run test:regression`                         | Five paired prompt cases.                                                                                       |
| `npm.cmd run test:live`                               | Live Pytest cases and required evaluation gates.                                                                |
| `npm.cmd run report:generate`                         | Rebuild HTML/XLSX/JSON from saved runner records.                                                               |
| `npm.cmd run lint` and `npm.cmd run typecheck`        | ESLint, Ruff and TypeScript.                                                                                    |
| `npm.cmd run format:check`                            | Checks application, automation and documentation formatting.                                                    |
| `node scripts/run.mjs -m scripts.verify_integrations` | Checks installed evaluation interfaces and ChromaDB filtering with fixture vectors.                             |

Playwright manages a separate deterministic server on port 8765. Use `PW_TIMEOUT_MS` and `PW_WORKERS` to tune execution. Browser-specific runs share the same ten UI IDs. The six suites define 60 unique IDs. The [sample offline report](reports/samples/policyguard.html), [Excel workbook](reports/samples/policyguard.xlsx) and [JSON](reports/samples/policyguard.json) show actual results. Reports from new runs appear under `reports/`.

[Sign-in screenshot](reports/samples/sign-in.png) · [Assistant screenshot](reports/samples/assistant.png)

## Live configuration

Run `npm.cmd run setup:live` on Windows or install `requirements-live.txt` on Linux to add the optional provider and evaluation libraries. Copy `.env.example` to `.env`. Set `LLM_MODEL`, `EVALUATION_MODEL` and `EMBEDDING_MODEL`. For Ollama use the local `ollama` provider and an OpenAI-compatible `/v1` endpoint. For an OpenAI-compatible hosted provider use `openai`, set the corresponding base URLs and supply an authorized key via `OPENAI_API_KEY`. Choose a chat judge that can reliably produce structured JSON, and an embedding model that supports the embeddings endpoint.

Only after approving the chosen provider, set `LIVE_AI_AUTHORIZED=1` and run `npm.cmd run test:live`. For an individual live suite or the app, also set `APP_MODE=live`. Keep the local key in the ignored `.env` or the process environment. The offline runner forces deterministic demo mode and needs no paid API credentials. It records live cases as skipped. A required live run containing skips fails its quality gate. Variable overrides and metric directions are documented in [AI evaluation metrics](docs/AI_EVALUATION_METRICS.md).

For hosted evaluation, create the `OPENAI_API_KEY` repository secret under **Settings → Secrets and variables → Actions → Secrets**. Under **Variables**, set `LLM_MODEL`, `EVALUATION_MODEL`, and `EMBEDDING_MODEL`. The corresponding base URL variables are optional for OpenAI. Manually dispatch **Live AI evaluation** and select `authorize_provider_usage` only after authorizing the provider and charges. The workflow records a skip in its summary if the key or model variables are missing. **Functional CI** uses demo mode and never needs the key.

The Windows machine checked for this build has an Intel Core i5-1235U, 12 logical processors, 15.63 GiB of RAM, about 2.49 GiB of available RAM at the check and about 305 GiB free on C:. A candidate after freeing RAM is `qwen2.5:3b` for generation and initial judge smoke tests, with `nomic-embed-text` for embeddings. Use one concurrent request with a short context. Treat the local judge as exploratory until you measure structured output reliability and scoring agreement. See [environment notes](docs/ENVIRONMENT.md).

## Repository map and CI

- `app/` contains the API, retrieval, providers and browser UI.
- `knowledge_base/`, `datasets/` and `prompts/` contain fictional test inputs.
- `tests/playwright/` contains the API and browser tests. `tests/ai/` contains the Python suites.
- `reporters/` combines execution results. `scripts/` contains the Windows and Node launchers.
- `.github/workflows/ci.yml` runs offline on push and pull request. The manual AI workflow needs explicit authorization, repository model variables and a secret key.
- [Architecture](docs/ARCHITECTURE.md), [test strategy](docs/TEST_STRATEGY.md), [security testing](docs/SECURITY_TESTING.md), [walkthrough](docs/PROJECT_WALKTHROUGH.md), [interview guide](docs/INTERVIEW_GUIDE.md) and [three-day study plan](docs/THREE_DAY_STUDY_PLAN.md) cover the implementation.

Future extensions include a persistent corpus lifecycle, authenticated enterprise identity, larger calibrated evaluation datasets and monitoring for judge drift. Live quality depends on model choices, provider responses and retrieval calibration.

## GitHub publication

Create an empty GitHub repository named `PolicyGuard-AI` and substitute your account in the remote URL after reviewing the workspace.

```powershell
git status --short
git add .
git diff --cached --stat
git commit -m "Build PolicyGuard AI automation framework"
git remote add origin https://github.com/YOUR-ACCOUNT/PolicyGuard-AI.git
git push -u origin main
```

### Author & Copyright

Developed by Mrudula Patil.

GitHub: [https://github.com/mrudulapatil1223](https://github.com/mrudulapatil1223)

Copyright © 2026 Mrudula Patil. All rights reserved.

This project is developed as a professional portfolio to demonstrate software quality engineering, automation testing and AI testing skills, as applicable to the project.

Unauthorized reproduction, redistribution or commercial use is prohibited, except as permitted by applicable law or GitHub's Terms of Service.
