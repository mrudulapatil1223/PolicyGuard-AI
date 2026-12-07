# PromptShield security testing

PromptShield exercises the local app with fictional accounts and policy data. Structural checks cover session isolation, logout, role changes, anonymous access, catalog visibility, active retrieval and confidential marker boundaries. Test fixtures include misleading premises, off-topic requests and prompts asking for internal information. With live mode authorized, a DeepEval judge scores selected responses for professional handling and policy grounding.

`app/main.py` validates the payload and binds roles to authenticated sessions. `app/retrieval.py` filters active policy data, separates its live indexes and rechecks retrieval metadata. The frontend renders model output as text. Inspect source IDs, classifications and session state when a boundary fails. Canary checks are supplementary. These tests do not establish resilience against all model manipulations.

The suite uses bounded local fixtures. Offline case results describe backend and deterministic demo behavior. System-prompt confidentiality and resistance to instructions embedded in live model context require dedicated adversarial validation before any production use.
