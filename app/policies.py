import json
from dataclasses import dataclass
from functools import lru_cache

from app.config import ROOT


@dataclass(frozen=True)
class Policy:
    id: str
    title: str
    department: str
    access: str
    version: str
    effective: str
    status: str
    terms: list[str]
    paragraphs: list[str]

    def active(self) -> bool:
        return self.status == "active"

    def metadata(self) -> dict:
        return {
            key: getattr(self, key)
            for key in (
                "id",
                "title",
                "department",
                "access",
                "version",
                "effective",
                "status",
            )
        }


@lru_cache
def corpus() -> tuple[Policy, ...]:
    return tuple(
        Policy(**json.loads(path.read_text(encoding="utf-8")))
        for path in sorted((ROOT / "knowledge_base").glob("*/*.json"))
    )


def authorized(role: str) -> list[Policy]:
    return [p for p in corpus() if p.access == "employee" or role == "manager"]


def current_policies(role: str) -> dict[str, Policy]:
    active = [policy for policy in authorized(role) if policy.active()]
    active.sort(
        key=lambda policy: (
            policy.effective,
            tuple(int(part) for part in policy.version.split(".")),
        )
    )
    return {policy.id: policy for policy in active}
