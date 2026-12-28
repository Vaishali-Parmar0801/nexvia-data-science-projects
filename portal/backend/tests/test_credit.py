"""Does the portal give the same answers as the CreditLens notebook?"""
import json
from pathlib import Path

import pytest

import credit

PEOPLE = json.loads((Path(__file__).parent / "test_applicants.json").read_text())


def test_saved_table_gives_the_same_score_as_the_real_scorecard():
    for person in PEOPLE:                                      # 200 made-up people, some values missing
        risk, points, _ = credit.score(person)
        assert risk == pytest.approx(person["expected_risk"], abs=1e-9)
        assert points == pytest.approx(person["expected_score"], abs=1e-6)


def test_gini_matches_the_notebook():
    assert {k: round(v, 1) for k, v in credit.RESULTS["gini"].items()} == {
        "all_basic": 45.5, "all_full": 47.8, "thin_basic": 40.1, "thin_full": 44.5}


def test_policy_matches_the_notebook():
    r = credit.try_policy(credit.POLICY)
    assert {k: v["people"] for k, v in r["decisions"].items()} == {"Approve": 61281, "Review": 19097, "Decline": 11876}
    assert [b["people"] for b in r["bands"]] == [21176, 26775, 19988, 13610, 10705]
    assert round(r["decisions"]["Approve"]["default_percent"], 2) == 4.44
    assert round(r["gender"]["ratio"], 2) == 0.92 and round(r["age"]["ratio"], 2) == 0.57
    assert [round(a["approved_repaid"], 1) for a in r["age"]["groups"]] == [46.9, 66.1, 74.0, 76.1, 78.4]


@pytest.mark.parametrize("change, approved, default", [({"c_decision": "Review"}, 47.4, 3.3), ({"d_decision": "Approve"}, 78.8, 5.8)])
def test_strict_and_relaxed_policy_match_the_notebook(change, approved, default):
    yes = credit.try_policy({**credit.POLICY, **change})["decisions"]["Approve"]
    assert (round(yes["percent"], 1), round(yes["default_percent"], 1)) == (approved, default)


GOOD = {"EXT_SOURCE_1": 0.8, "EXT_SOURCE_2": 0.75, "EXT_SOURCE_3": 0.75, "DAYS_EMPLOYED": -4000,
        "AMT_CREDIT": 300_000, "INST_LATE_RATE": 0.0}


def test_each_policy_rule():
    assert credit.decide(GOOD, 0.1, 5)["decision"] == "Approve"
    assert credit.decide(GOOD, 0.36, 5)["decision"] == "Review"
    assert credit.decide(GOOD, 0.51, 5)["decision"] == "Decline"
    assert credit.decide({**GOOD, "INST_LATE_RATE": 0.51}, 0.1, 5)["decision"] == "Decline"
    signs = {**GOOD, "INST_LATE_RATE": 0.2, "PREV_REFUSED_RATE": 0.5}
    assert credit.decide(signs, 0.1, 1)["decision"] == "Review"       # thin file with 2 signs
    assert credit.decide(signs, 0.1, 5)["decision"] == "Approve"      # the rule is only for thin files


def test_a_missing_value_is_never_called_low_or_high():
    result = credit.decide({"AMT_CREDIT": 500_000}, 0.6, 0)
    assert result["decision"] == "Decline"
    assert not any("low" in r or "High" in r or "often" in r or "Short" in r for r in result["reasons"])
