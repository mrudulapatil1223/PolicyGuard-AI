import pytest

from evaluation import capture, cases, record, require_live, signed_client
from judges import deep_metric


@pytest.mark.deepeval
@pytest.mark.parametrize("case", cases("policy_questions"))
def test_live_answer_quality(case, details):
    require_live(details, case)
    with signed_client() as client:
        data = capture(client, case, details)
    score, reason = deep_metric(case["metric"], case, data)
    assert record(details, case["metric"], score, reason), "DeepEval threshold not met"
