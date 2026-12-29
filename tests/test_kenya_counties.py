"""Integrity checks on the committed frontend/src/data/kenya-counties.json."""

import json
from itertools import combinations
from pathlib import Path

DATA = json.loads(
    (Path(__file__).parent.parent / "frontend/src/data/kenya-counties.json").read_text()
)
COUNTIES = DATA["counties"]
NAT = DATA["national"]
W, H = DATA["viewBox"]


def test_47_unique_codes_and_slugs() -> None:
    assert len(COUNTIES) == 47
    assert len({c["code"] for c in COUNTIES}) == 47
    assert len({c["slug"] for c in COUNTIES}) == 47


def test_registered_2022_reconciles_to_form_34c() -> None:
    assert sum(c["registered2022"] for c in COUNTIES) + 10443 == 22120458


def test_did_not_vote_is_registered_minus_voted() -> None:
    for c in COUNTIES:
        assert c["didNotVote2022"] == c["registered2022"] - c["voted2022"], c["slug"]


def test_national_figures() -> None:
    assert NAT["didNotVote2022"] == 7793707
    assert NAT["margin2022"] == 233211


def test_2026_register_sums() -> None:
    total = sum(c["registered2026"] for c in COUNTIES)
    assert total == NAT["countyRegistered2026"]
    assert sum(c["young2026"] for c in COUNTIES) <= total


def test_people_circles_in_viewbox_and_non_overlapping() -> None:
    # packing output is rounded to 0.1 — migori/kisii stick out ~0.04 units
    eps = 0.5
    for c in COUNTIES:
        assert c["px"] - c["r"] >= -eps and c["px"] + c["r"] <= W + eps, c["slug"]
        assert c["py"] - c["r"] >= -eps and c["py"] + c["r"] <= H + eps, c["slug"]
    for a, b in combinations(COUNTIES, 2):
        d = ((a["px"] - b["px"]) ** 2 + (a["py"] - b["py"]) ** 2) ** 0.5
        assert d >= a["r"] + b["r"] - 2, (a["slug"], b["slug"])
