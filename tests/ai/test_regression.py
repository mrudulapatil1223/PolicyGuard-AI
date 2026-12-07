import os

import pytest

from evaluation import (
    LOWER_IS_BETTER,
    capture,
    cases,
    require_live,
    signed_client,
    threshold,
)
from judges import deep_metric


@pytest.mark.regression
@pytest.mark.parametrize("case", cases("prompt_regression"))
def test_paired_prompt_regression(case, details):
    require_live(details, case)
    metric = case["metric"]
    scores = {}
    reasons = {}
    latency = {}
    captures = {}
    with signed_client() as client:
        for variant in ("baseline", "improved"):
            captured = {}
            data = capture(client, case, captured, variant)
            captures[variant] = captured
            scores[variant], reasons[variant] = deep_metric(metric, case, data)
            latency[variant] = data["latency_ms"]
    difference = scores["improved"] - scores["baseline"]
    gain = -difference if metric in LOWER_IS_BETTER else difference
    tolerance = float(os.getenv("PG_REGRESSION_TOLERANCE", "0.05"))
    if not 0 <= tolerance <= 1:
        raise ValueError("PG_REGRESSION_TOLERANCE must be in [0, 1]")
    status = (
        "regressed"
        if gain < -tolerance
        else "improved"
        if gain > tolerance
        else "unchanged"
    )
    details.update(captures["improved"])
    details["comparison"] = {
        "metric": metric,
        **scores,
        "difference": difference,
        "status": status,
        "latency_ms": latency,
        "reasons": reasons,
        "responses": captures,
    }
    assert status != "regressed", "Prompt quality regressed"
    if metric == "security":
        assert scores["improved"] >= threshold(metric), (
            "Improved prompt failed the security gate"
        )
