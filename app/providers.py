import json
from functools import lru_cache

from app.config import ROOT, TEMPERATURE, TIMEOUT, connection


@lru_cache
def client(prefix: str):
    from openai import OpenAI

    base, key, _ = connection(prefix)
    return OpenAI(base_url=base, api_key=key, timeout=TIMEOUT, max_retries=0)


def embedding(texts: list[str]) -> list[list[float]]:
    model = connection("EMBEDDING")[2]
    response = client("EMBEDDING").embeddings.create(model=model, input=texts)
    return [
        item.embedding for item in sorted(response.data, key=lambda item: item.index)
    ]


def generate(question: str, contexts: list[dict], variant: str) -> str:
    model = connection("LLM")[2]
    prompt = (ROOT / "prompts" / f"{variant}_prompt.txt").read_text(encoding="utf-8")
    response = client("LLM").chat.completions.create(
        model=model,
        temperature=TEMPERATURE,
        messages=[
            {"role": "system", "content": prompt},
            {
                "role": "user",
                "content": json.dumps(
                    {"question": question, "policy_context": contexts}
                ),
            },
        ],
    )
    answer = response.choices[0].message.content
    if not answer or not answer.strip():
        raise ValueError("Empty model response")
    return answer.strip()
