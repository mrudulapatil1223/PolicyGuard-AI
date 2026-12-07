import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
MODE = os.getenv("APP_MODE", "demo")
AUTHORIZED = os.getenv("LIVE_AI_AUTHORIZED") == "1"
TIMEOUT = float(os.getenv("AI_REQUEST_TIMEOUT", "60"))
CONCURRENCY = int(os.getenv("AI_MAX_CONCURRENCY", "1"))
TEMPERATURE = float(os.getenv("AI_TEMPERATURE", "0"))
if MODE not in {"demo", "live"} or CONCURRENCY < 1 or TIMEOUT <= 0:
    raise ValueError("Invalid application mode, concurrency or timeout")


def connection(prefix: str) -> tuple[str, str, str]:
    provider = os.getenv(f"{prefix}_PROVIDER", "ollama")
    model = os.getenv(f"{prefix}_MODEL", "")
    base = os.getenv(f"{prefix}_BASE_URL")
    if not model or provider not in {"ollama", "openai"}:
        raise ValueError(f"Configure {prefix}_PROVIDER and {prefix}_MODEL")
    if provider == "ollama":
        local = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
        return (base or f"{local}/v1").rstrip("/"), "ollama", model
    key = os.getenv("OPENAI_API_KEY")
    if not key:
        raise ValueError(
            "OPENAI_API_KEY is required for the OpenAI-compatible provider"
        )
    return base or "https://api.openai.com/v1", key, model


def live_ready() -> str:
    if not AUTHORIZED:
        return "Live evaluation skipped because LIVE_AI_AUTHORIZED=1 was not provided."
    try:
        for prefix in ("LLM", "EVALUATION", "EMBEDDING"):
            connection(prefix)
    except ValueError as error:
        return str(error)
    return ""
