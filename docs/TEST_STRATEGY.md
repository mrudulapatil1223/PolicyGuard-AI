# Test strategy

The stable IDs cover 10 UI, 10 API, 10 DeepEval, 10 Ragas, 15 PromptShield and 5 prompt regression scenarios. A browser project is an execution dimension. Three browser projects expand 20 functional scenarios into 40 executions.

The Page Object Model centralizes sign-in and asking questions. Browser tests use accessible role and label selectors. A route barrier makes the loading assertion deterministic. The API suite covers authentication, bad inputs, response data and a test-entry-point timeout. Screenshots and traces are captured automatically on failure.

Python collects live tests even when authorization is absent. Deterministic RAG assertions run in demo mode and are recorded separately on skipped semantic rows. The offline gate fails on test errors or failures. The live gate additionally fails when a required evaluation is skipped. Browser, test server and hosted CI execution are independent validation contexts.
