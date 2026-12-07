import json
import os
from pathlib import Path

import pytest


@pytest.fixture
def details(request):
    payload = {}
    request.node.details = payload
    return payload


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    report = outcome.get_result()
    if report.when != "call" and report.passed:
        return
    row = getattr(item, "details", {}).copy()
    marker = next(
        (
            name
            for name in ("security", "deepeval", "ragas", "regression")
            if item.get_closest_marker(name)
        ),
        "pytest",
    )
    row.update(
        id=item.callspec.params["case"]["id"]
        if hasattr(item, "callspec")
        else item.name,
        name=row.get(
            "name",
            item.name.split("[")[0].replace("test_", "").replace("_", " ").title(),
        ),
        category=marker,
        framework={
            "security": "PromptShield",
            "deepeval": "DeepEval",
            "ragas": "Ragas",
            "regression": "DeepEval",
        }.get(marker, "Pytest"),
        status="error"
        if report.failed
        and (call.excinfo is None or not isinstance(call.excinfo.value, AssertionError))
        else report.outcome,
        duration=round(report.duration * 1000, 2),
    )
    if report.skipped:
        row["reason"] = report.longrepr[2].removeprefix("Skipped: ")
    elif report.failed:
        row["reason"] = (
            str(call.excinfo.value)
            if row["status"] == "failed"
            else f"{call.excinfo.typename if call.excinfo else 'Runner error'} during execution"
        )
    item.config._policy_rows.append(row)


def pytest_configure(config):
    config._policy_rows = []
    os.environ.setdefault("DEEPEVAL_TELEMETRY_OPT_OUT", "YES")
    os.environ.setdefault("RAGAS_DO_NOT_TRACK", "true")


def pytest_sessionfinish(session, exitstatus):
    folder = Path("reports")
    folder.mkdir(exist_ok=True)
    (folder / "pytest-results.json").write_text(
        json.dumps(session.config._policy_rows, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
