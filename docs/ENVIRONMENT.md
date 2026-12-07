# Windows environment

| Component     | Observed                                                          |
| ------------- | ----------------------------------------------------------------- |
| Node.js / npm | 26.14.0 / 11.21.3, reused                                         |
| Git           | 2.56.1.windows.1, reused                                          |
| Python / pip  | 3.12.10 / 25.0.1, workspace-local runtime and virtual environment |
| Playwright    | 1.65.1, reused matching Chromium, Firefox and WebKit binaries     |
| CPU           | Intel Core i5-1235U, 12 logical processors                        |
| RAM           | 15.63 GiB total and 2.49 GiB free at the check                    |
| Disk          | Approximately 305 GiB free on C:                                  |
| Ollama        | Executable was unavailable on PATH                                |

For optional local model setup, download [Ollama for Windows](https://ollama.com/download/windows), run the per-user installer, and open a new terminal. If Windows requests approval under your device's installation policy, ask the device administrator to approve the signed installer. Then run:

```powershell
ollama --version
ollama pull qwen2.5:3b
ollama pull nomic-embed-text
ollama list
```

The chat candidate supports the Ollama chat endpoint and the embedding model serves the embeddings endpoint. DeepEval's custom judge validates returned JSON against its requested schema, and Ragas uses chat and embeddings through its LangChain adapters. Compatibility at the protocol and adapter level does not establish judge reliability. Real structured outputs, latency and agreement with human judgments still need a live smoke run. Start with one concurrent request after freeing RAM. [DeepEval metrics](https://deepeval.com/docs/metrics-introduction) · [Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/) · [Qwen Ollama guide](https://qwen.readthedocs.io/en/stable/run_locally/ollama.html) · [Embedding model](https://ollama.com/library/nomic-embed-text)
