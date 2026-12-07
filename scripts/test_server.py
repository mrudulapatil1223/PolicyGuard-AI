from httpx import ReadTimeout

from app.main import app
from app.retrieval import retrieve


def fixture_retrieval(question: str, role: str, live: bool):
    if question == "Fixture provider timeout":
        raise ReadTimeout("Deterministic test provider timeout")
    return retrieve(question, role, live)


def start():
    import uvicorn

    # The timeout fixture exists exclusively in this test entry point.
    import app.main as main

    main.retrieve = fixture_retrieval
    uvicorn.run(app, host="127.0.0.1", port=8765)


if __name__ == "__main__":
    start()
