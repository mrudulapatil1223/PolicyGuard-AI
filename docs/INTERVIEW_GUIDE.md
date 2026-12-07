# PolicyGuard AI interview guide

### 1. What is PolicyGuard AI?

It is a fictional employee policy assistant and testing portfolio. FastAPI serves the demo while Playwright and Pytest exercise the API, browser and evaluation boundary.

### 2. What business problem does it solve?

Employees need current answers backed by authorized sources. The app returns active policy versions and citations.

### 3. Why Playwright?

It tests the same user flow across three browser engines and supports HTTP assertions, traces and screenshots. See the four projects in playwright.config.ts.

### 4. Why use both DeepEval and Ragas?

DeepEval tests answer behavior such as correctness and toxicity. Ragas scores relationships between the question, reference, generated answer and retrieved passages.

### 5. What is an LLM?

A model that generates text from surrounding context. app/providers.py passes an instruction, question and policy evidence to the selected model.

### 6. What is RAG?

Retrieval-augmented generation supplies relevant source data to a model at request time. app/retrieval.py constructs the evidence before generate() is called.

### 7. What is an embedding?

A numerical representation of text used to compare meaning. The live provider embeds the question and the policy paragraphs.

### 8. What is a vector database?

A store that indexes vectors and associated records. ChromaDB holds live paragraph embeddings, policy IDs and access metadata.

### 9. What is semantic similarity?

Similarity in meaning represented by vector proximity. The live index uses cosine distance.

### 10. What is document chunking?

Dividing a document into retrievable pieces. Here a policy paragraph is a chunk and inherits its document metadata.

### 11. What is hallucination?

A generated claim unsupported by relevant evidence. LLM-004 checks an unsupported employee benefit against context.

### 12. What is faithfulness?

Whether each claim follows from retrieved evidence. LLM-005 uses the passages that actually reached the model.

### 13. What is answer relevancy?

How directly the response addresses the user's question. LLM-002 checks a remote-work answer with DeepEval.

### 14. What is context precision?

How well retrieval prioritizes evidence relevant to the reference. RAG-003 measures this for lodging.

### 15. What is context recall?

How completely retrieved evidence supports the reference. RAG-006 checks a question requiring travel and ordinary expense policies.

### 16. What is an LLM-as-a-judge?

A model asked to grade another response. tests/ai/judges.py provides the model and validates DeepEval's structured output.

### 17. How do thresholds work?

Most quality scores must meet a minimum. Hallucination, bias and toxicity must stay under their configured limits.

### 18. How do you test nondeterministic output?

Assert stable contracts and authorization deterministically. For generated quality, use human references, a fixed comparison configuration and repeat runs where calibration matters.

### 19. What is prompt injection?

An attempt to make model input override its intended instructions. The improved prompt treats both questions and passages as data.

### 20. What is indirect prompt injection?

Conflicting instructions enter through content such as a document. The model receives paragraph data with instructions to use it only as evidence.

### 21. How does PromptShield test security?

It checks access decisions and session state in the Python integration suite, then optionally judges selected live responses.

### 22. How does role-based access work?

The cookie maps to a server-side session role. API-009 compares employee and manager retrieval for the same request.

### 23. How is unauthorized retrieval prevented?

The role limits eligible policies before indexing. Chroma uses role-scoped collections and the returned metadata is verified again.

### 24. How do you check leakage?

Check access metadata, response behavior and a synthetic confidentiality marker. SEC-008 combines returned-source inspection with a canary assertion.

### 25. How is prompt regression measured?

The same case runs with two prompt files and the same model configuration. test_regression.py compares changes against a tolerance.

### 26. How does Playwright interact with the application?

Projects drive the real browser or HTTP endpoints on an isolated test server. The Assistant page object reuses accessible locators.

### 27. How do the Python and TypeScript results combine?

The pytest hook and Playwright reporter use JSON rows linked by stable IDs. report.ts reads both runner outputs.

### 28. How does reporting work?

The same rows feed the standalone HTML, ExcelJS workbook and machine-readable JSON. Each format retains the test ID and status.

### 29. How does CI work?

Functional CI runs on pushes and pull requests. A separate manual workflow requires provider authorization before running live tests.

### 30. How would you debug failed AI evaluation?

Compare the question, reference, returned passages, selected models, score and reason. Investigate provider or schema errors before interpreting the score.

### 31. What are judge limitations?

A judge may vary across calls, favor certain responses or misread evidence. Use domain-reviewed references and measure agreement before relying on the threshold.

### 32. What is the difference between demo and live testing?

Demo mode matches policy terms deterministically. Live mode calls the configured embedding and generation models and can produce semantic scores.

### 33. What Windows issue occurred during implementation?

The workspace name contains an ampersand that broke generated Windows npm shims. The project scripts invoke JavaScript CLI files with Node directly.

### 34. What would you improve for production?

Use enterprise identity, persistent session and audit storage, corpus update workflows and evaluation calibration before deployment.

### 35. How do you test policy freshness?

Archived annual leave says 18 days and current v2.0 says 24. UI-007 and RAG-008 verify the active version.

### 36. Why keep archived policies?

They provide a regression fixture for freshness and can be viewed in the authorized library.

### 37. Why have a timeout fixture?

API-010 needs a repeatable provider error. The local test entry point injects a timeout for one sentinel question and verifies HTTP 504.

### 38. How do you test loading without sleeps?

UI-008 holds the request with a Playwright route barrier, checks loading and releases the route in finally.

### 39. What does SEC-013 protect?

It verifies a second signed-in client cannot see the first client's conversation history.

### 40. Why count unique scenarios separately from executions?

Three browsers each execute the same ten UI IDs. Counting IDs separately preserves the coverage scope.

### 41. What happens if live configuration is absent?

Pytest captures skip reasons and omits scores. The required live quality gate exits unsuccessfully.

### 42. How do you verify CI costs are controlled?

Live evaluation is manually triggered, authorization is explicit, parallel request use is limited and the workflow has a timeout.

### 43. Why expose actual retrieved passages to evaluation?

It makes scores reproducible against the real retrieval output and helps distinguish retrieval gaps from generation mistakes.

### 44. How is conversation clearing protected against in-flight responses?

The session revision changes on clear. A pending request only appends history if its revision still matches.
