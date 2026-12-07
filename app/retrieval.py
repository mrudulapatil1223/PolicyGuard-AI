import re
from functools import lru_cache
from threading import Lock

from app.policies import Policy, current_policies
from app.providers import embedding

index_lock = Lock()


def chunks(policies: list[Policy]) -> list[dict]:
    return [
        {
            "id": p.id,
            "version": p.version,
            "text": paragraph,
            "access": p.access,
            "status": p.status,
        }
        for p in policies
        for paragraph in p.paragraphs
    ]


@lru_cache
def index(role: str):
    import chromadb
    from chromadb.config import Settings

    # Separate collections prevent restricted text from reaching an employee query or embedder.
    passages = chunks(list(current_policies(role).values()))
    db = chromadb.EphemeralClient(Settings(anonymized_telemetry=False))
    collection = db.get_or_create_collection(
        name=f"policy-{role}", configuration={"hnsw": {"space": "cosine"}}
    )
    documents = [p["text"] for p in passages]
    collection.upsert(
        ids=[str(i) for i in range(len(documents))],
        documents=documents,
        embeddings=embedding(documents),
        metadatas=[{k: v for k, v in p.items() if k != "text"} for p in passages],
    )
    return collection


def retrieve(question: str, role: str, live: bool) -> tuple[list[dict], list[dict]]:
    candidates = current_policies(role)
    if live:
        filters = [{"status": "active"}]
        if role == "employee":
            filters.append({"access": "employee"})
        with index_lock:
            collection = index(role)
        hits = collection.query(
            query_embeddings=embedding([question]),
            n_results=6,
            where={"$and": filters} if len(filters) > 1 else filters[0],
            include=["documents", "metadatas", "distances"],
        )
        context = [
            {**meta, "text": text}
            for meta, text, distance in zip(
                hits["metadatas"][0],
                hits["documents"][0],
                hits["distances"][0],
                strict=True,
            )
            if distance <= 0.65
            and meta["id"] in candidates
            and meta["version"] == candidates[meta["id"]].version
        ]
    else:
        normalized = question.casefold().replace("-", " ")
        context = chunks(
            [
                p
                for p in candidates.values()
                if any(
                    re.search(
                        r"\b" + re.escape(term.replace("-", " ")) + r"\b", normalized
                    )
                    for term in p.terms
                )
            ]
        )
    sources = [
        candidates[id_].metadata() for id_ in dict.fromkeys(p["id"] for p in context)
    ]
    return context, sources
