# Architecture

The static frontend calls `app/main.py`. FastAPI validates requests with Pydantic, authenticates the opaque cookie and resolves the role server-side. History is bounded and scoped to the authenticated session. A revision counter prevents an in-flight answer from repopulating cleared history.

```mermaid
flowchart LR
    Login --> Session
    Chat --> Session
    Session --> ACL[Authorized active policies]
    ACL --> Demo[Deterministic matching]
    ACL --> Index[Role-specific ChromaDB index]
    Index --> Context[Retrieved policy paragraphs]
    Demo --> Context
    Context --> Answer
    Answer --> History
```

`app/policies.py` loads versioned fictional records. `app/retrieval.py` splits by paragraph and filters by status before indexing. Live retrieval uses cosine distance and verifies role, ID and version again after querying. The ChromaDB index is process-local and rebuilt when the service restarts. The demo returns source text for reproducibility. `app/providers.py` handles live embedding and generation.

`app/config.py` loads model and provider settings. Chat includes the passages used for generation so test evaluators can score what the application actually retrieved. Conversation history supports viewing prior turns. Each question is evaluated independently of previous turn text.
