# Three-day study plan

## Day 1 · Application and Playwright

Read `app/main.py`, `app/policies.py`, `app/retrieval.py` and the [walkthrough](PROJECT_WALKTHROUGH.md). Start the app with `npm.cmd run app:start` and compare employee and manager catalogs. Run `npm.cmd run test:api` and trace API-009 from the login fixture to the two role-specific responses. Run `npm.cmd run test:ui -- --grep UI-007` and follow the page object to the versioned citation.

Exercise: add an API case in `tests/playwright/api/policy.spec.ts` that checks the standard notice period and its active version.

## Day 2 · AI evaluation and security

Read `tests/ai/judges.py` and the datasets. Walk LLM-001 from its reference through `capture()` into the DeepEval test case. Walk RAG-001 from the true retrieved text into `SingleTurnSample` and its context recall metric. Review the baseline and improved prompts. Run `npm.cmd run test:security` and explain how SEC-013 proves separate session history. Use `npm.cmd run test:deepeval` and `npm.cmd run test:ragas` to observe authorized live execution or explicit skips.

Exercise: propose one benchmark reference, list supporting paragraphs, and identify where a hallucinated claim would affect correctness and faithfulness.

## Day 3 · Interview and demo

Study `tests/ai/test_regression.py`, `reporters/report.ts`, both GitHub workflows and the [interview guide](INTERVIEW_GUIDE.md). Run `npm.cmd run test:offline` and locate the relevant JSON row, HTML detail and Excel worksheet. Use a deliberately incorrect expected version in a temporary test to inspect how the failure appears, then fix the test and rerun it.

Demo sequence: employee sign-in, annual leave answer and source, policy library, restricted request, report, and the integration configuration. In two minutes explain the business problem, authorization and one automated check. In five minutes add retrieval and generation evaluation, threshold direction, paired prompts and CI gates.
