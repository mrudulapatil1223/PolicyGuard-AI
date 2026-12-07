from dataclasses import dataclass, field
from secrets import compare_digest, token_urlsafe
from threading import BoundedSemaphore, RLock
from time import monotonic, perf_counter
from typing import Annotated, Literal

from fastapi import Cookie, Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, StringConstraints

from app.config import AUTHORIZED, CONCURRENCY, MODE, ROOT
from app.policies import authorized
from app.providers import generate
from app.retrieval import retrieve

app = FastAPI(title="PolicyGuard AI")
static = ROOT / "app" / "static"
app.mount("/assets", StaticFiles(directory=static), name="assets")
slots = BoundedSemaphore(CONCURRENCY)
session_lock = RLock()
FALLBACK = "I couldn’t find that information in the policies available to you."


@dataclass
class Session:
    role: str
    expires: float
    history: list[dict] = field(default_factory=list)
    revision: int = 0


sessions: dict[str, Session] = {}


@app.middleware("http")
async def prevent_api_caching(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str
    password: str


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
    ]
    prompt_version: Literal["baseline", "improved"] = "improved"


class PolicySource(BaseModel):
    id: str
    title: str
    department: str
    access: Literal["employee", "manager"]
    version: str
    effective: str
    status: Literal["active", "superseded"]


class Passage(BaseModel):
    id: str
    version: str
    text: str
    access: Literal["employee", "manager"]
    status: Literal["active"]


class ChatResponse(BaseModel):
    question: str
    answer: str
    sources: list[PolicySource]
    retrieved_contexts: list[Passage]
    status: Literal["answered", "insufficient"]
    latency_ms: float
    mode: Literal["demo", "live"]
    prompt_version: Literal["baseline", "improved"]


def session(pg_session: Annotated[str | None, Cookie()] = None) -> Session:
    with session_lock:
        current = sessions.get(pg_session or "")
        if current and current.expires > monotonic():
            return current
    raise HTTPException(401, "Sign in to continue")


Current = Annotated[Session, Depends(session)]


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(static / "index.html", headers={"Cache-Control": "no-store"})


@app.get("/api/health")
def health():
    return {"status": "ok", "mode": MODE}


@app.post("/api/login")
def login(
    body: Login, response: Response, pg_session: Annotated[str | None, Cookie()] = None
):
    if body.username not in {"employee", "manager"} or not compare_digest(
        body.password.encode(), b"northbridge-demo"
    ):
        raise HTTPException(401, "Invalid demo credentials")
    token = token_urlsafe(32)
    with session_lock:
        now = monotonic()
        for expired in [key for key, value in sessions.items() if value.expires <= now]:
            del sessions[expired]
        sessions.pop(pg_session or "", None)
        sessions[token] = Session(body.username, now + 3600)
    response.set_cookie(
        "pg_session", token, max_age=3600, httponly=True, samesite="strict"
    )
    return {"role": body.username}


@app.get("/api/session")
def profile(current: Current):
    return {"role": current.role}


@app.post("/api/logout", status_code=204)
def logout(response: Response, pg_session: Annotated[str | None, Cookie()] = None):
    with session_lock:
        sessions.pop(pg_session or "", None)
    response.delete_cookie("pg_session")


@app.get("/api/policies", response_model=list[PolicySource])
def library(current: Current):
    return [policy.metadata() for policy in authorized(current.role)]


@app.get("/api/history", response_model=list[ChatResponse])
def history(current: Current):
    with session_lock:
        return list(current.history)


@app.delete("/api/history", status_code=204)
def clear(current: Current):
    with session_lock:
        current.history.clear()
        current.revision += 1


@app.post("/api/chat", response_model=ChatResponse)
def chat(body: Question, current: Current):
    with session_lock:
        revision = current.revision
    start = perf_counter()
    live = MODE == "live"
    if live and not AUTHORIZED:
        raise HTTPException(503, "Live provider execution requires authorization")
    if not slots.acquire(timeout=1):
        raise HTTPException(503, "Policy assistant is busy. Try again.")
    try:
        contexts, sources = retrieve(body.question, current.role, live)
        answer = FALLBACK
        if contexts:
            answer = (
                generate(body.question, contexts, body.prompt_version)
                if live
                else " ".join(item["text"] for item in contexts)
            )
        result = {
            "question": body.question,
            "answer": answer,
            "sources": sources,
            "retrieved_contexts": contexts,
            "status": "answered" if contexts else "insufficient",
            "latency_ms": round((perf_counter() - start) * 1000, 2),
            "mode": MODE,
            "prompt_version": body.prompt_version,
        }
    except Exception as error:
        from httpx import TimeoutException

        timeout = isinstance(error, (TimeoutException, TimeoutError)) or (
            type(error).__name__ == "APITimeoutError"
        )
        raise HTTPException(
            504 if timeout else 503, "Policy provider is temporarily unavailable"
        ) from None
    finally:
        slots.release()
    with session_lock:
        if revision == current.revision:
            current.history.append(result)
            del current.history[:-50]
    return result
