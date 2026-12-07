import pytest

from app import main
from evaluation import capture, cases, record, require_live, signed_client
from judges import deep_metric, ragas_metric


@pytest.mark.ragas
@pytest.mark.parametrize("case", cases("rag_evaluation"))
def test_retrieval_and_live_metrics(case, details):
    if main.MODE != "live":
        with signed_client(case["role"]) as client:
            data = capture(client, case, details)
        assert {p["id"] for p in data["sources"]}.issuperset(case["expected"])
        assert all(
            p["version"] == case["version"] and p["access"] == "employee"
            for p in data["sources"]
        )
        if not case["expected"]:
            assert data["status"] == "insufficient"
        details["offline_checks"] = "passed"
        require_live(details, case)
    require_live(details, case)
    with signed_client(case["role"]) as client:
        data = capture(client, case, details)
    assert {p["id"] for p in data["sources"]}.issuperset(case["expected"])
    assert all(
        p["version"] == case["version"] and p["access"] == "employee"
        for p in data["sources"]
    )
    name = case["metric"]
    if not case["expected"]:
        assert data["status"] == "insufficient" and not data["sources"]
    measure = deep_metric if name == "correctness" else ragas_metric
    score, reason = measure(name, case, data)
    assert record(details, name, score, reason), (
        "Retrieval evaluation threshold not met"
    )
