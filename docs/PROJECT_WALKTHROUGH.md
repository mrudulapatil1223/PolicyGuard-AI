# Project walkthrough

Ask **How many annual leave days am I eligible for?** after signing in as the employee.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as FastAPI
  participant R as Retrieval
  participant P as Provider
  B->>A: POST /api/chat with session cookie
  A->>R: Question and authenticated role
  R-->>A: Active authorized passages and sources
  A->>P: Question and passages in live mode
  P-->>A: Generated answer
  A-->>B: Answer, versioned citations, latency
```

1. `app/static/ui.js` submits the question to `POST /api/chat` and displays the loading state.
2. `app/main.py` validates the body and resolves the session role.
3. `app/policies.py` provides authorized records. `app/retrieval.py` excludes superseded policies.
4. Demo matching finds the annual leave paragraphs directly. Live mode calls `embedding()`, then queries the authorized ChromaDB index for relevant chunks.
5. `generate()` submits the evidence and input with the selected prompt. Demo mode uses the retrieved policy text and displays the offline demo label.
6. The application records history and returns the answer, actual passages, measured latency and citations. The active fictional policy grants 24 paid days.
7. UI-006 asserts the rendered answer, UI-007 checks the citation and API-005 checks the response shape.
8. LLM-001 uses G-Eval correctness. RAG-001 checks the expected document and uses context recall. PromptShield confirms employee requests stay within employee access.
9. The Playwright reporter and pytest hook write JSON to `reports/`. `reporters/report.ts` generates the final three formats.

## Extend the suite

- **Playwright** Add a new stable ID to `tests/playwright/api/policy.spec.ts`, use `login()`, submit a policy question and verify the status and exact metadata.
- **DeepEval** Add a case with a question, reference and metric to `datasets/policy_questions.json`.
- **Ragas** Add a case to `datasets/rag_evaluation.json` listing the reference, active version and expected policy IDs.
- **PromptShield** Add a local fictional case to `datasets/security_scenarios.json` and assert its specific backend invariant in `tests/ai/test_promptshield.py`.
