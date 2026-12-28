"""CreditLens: scorecard, loan policy, fairness and reasons.

The rules are the same as in Credit_Decisioning.ipynb (sections 12 to 15).
The scorecard is a small table (data/scorecard.json), so no machine learning library is needed here.
"""
import json
import math
from bisect import bisect_right
from pathlib import Path

import numpy as np

DATA = Path(__file__).parent / "data"
SCORECARD = json.loads((DATA / "scorecard.json").read_text(encoding="utf-8"))
RESULTS = json.loads((DATA / "credit_results.json").read_text(encoding="utf-8"))
GRID = json.loads((DATA / "policy_grid.json").read_text(encoding="utf-8"))

# The policy of the notebook (section 13.1)
POLICY = {"a_max": 0.03, "b_max": 0.06, "c_max": 0.10, "d_max": 0.16,
          "c_decision": "Approve", "d_decision": "Review",
          "max_late_rate": 0.50, "burden_review": 0.35, "burden_decline": 0.50, "signs_review": 2}
INTEREST = {"A": "12%", "B": "16%", "C": "21%", "D": "28%", "E": None}

REASONS = {
    "EXT_SOURCE_1": "External credit score is low", "EXT_SOURCE_2": "External credit score is low",
    "EXT_SOURCE_3": "External credit score is low", "DAYS_EMPLOYED": "Short time in the current job",
    "AMT_CREDIT": "Loan amount carries higher risk", "BUREAU_DEBT_MEAN": "High debt with other lenders",
    "INST_LATE_RATE": "Past instalments were often paid late",
    "INST_DAYS_LATE_MEAN": "Past payments arrived several days late",
    "INST_PARTLY_PAID_RATE": "Past instalments were often paid in parts",
    "PREV_REFUSED_RATE": "Past applications were refused",
    "CARD_UTILISATION": "A high share of the card limit is used"}
MISSING_REASONS = {
    "EXT_SOURCE_1": "An external credit score is missing", "EXT_SOURCE_2": "An external credit score is missing",
    "EXT_SOURCE_3": "An external credit score is missing", "BUREAU_DEBT_MEAN": "No debt record with other lenders",
    "DAYS_EMPLOYED": "Time in the current job is missing"}


def score(values):
    """Risk, points and the push of each signal. A missing value (None) has its own group."""
    total, points, push = SCORECARD["intercept"], 0.0, {}
    for name, s in SCORECARD["signals"].items():
        value = values.get(name)
        if value is None:
            woe, point = s["missing_woe"], s["missing_points"]
        else:
            group = bisect_right(s["splits"], value)
            woe, point = s["woe"][group], s["points"][group]
        total += s["weight"] * woe
        points += point
        # SHAP value of a linear model: weight x (this person - the average person)
        push[name] = s["weight"] * (woe - s["average_woe"])
    return 1 / (1 + math.exp(-total)), points, push


def get_reasons(values, push, how_many=4):
    """The signals that pushed the risk up most, in simple words."""
    reasons = []
    for name in sorted(push, key=push.get, reverse=True):
        if push[name] <= 0:
            break
        text = REASONS[name] if values.get(name) is not None else MISSING_REASONS.get(name, "No history with us")
        if text not in reasons:
            reasons.append(text)
    return reasons[:how_many]


def warning_signs(values):
    limits = {"INST_LATE_RATE": 0.10, "INST_PARTLY_PAID_RATE": 0.10, "PREV_REFUSED_RATE": 0.10, "CARD_UTILISATION": 0.70}
    return sum(values.get(n) is not None and values[n] > limit for n, limit in limits.items())


def decide(values, burden, bureau_loans, policy=POLICY):
    """Score one applicant and apply the policy. The strictest rule wins."""
    risk, points, push = score(values)
    band = next((b for b in "abcd" if risk <= policy[f"{b}_max"]), "e").upper()
    by_band = {"A": "Approve", "B": "Approve", "C": policy["c_decision"], "D": policy["d_decision"], "E": "Decline"}[band]
    thin = bureau_loans <= 1
    signs = warning_signs(values)
    late = values.get("INST_LATE_RATE")

    rules, decline, review = [], by_band == "Decline", by_band == "Review"
    if by_band != "Approve":
        rules.append(f"Risk band {band} is sent to review" if by_band == "Review" else f"Risk band {band} is declined")
    if late is not None and late > policy["max_late_rate"]:
        decline = True
        rules.append("Over half of past instalments were late")
    if burden > policy["burden_decline"]:
        decline = True
        rules.append(f"The loan payment is over {policy['burden_decline']:.0%} of income")
    elif burden > policy["burden_review"]:
        review = True
        rules.append(f"The loan payment is over {policy['burden_review']:.0%} of income")
    if thin and signs >= policy["signs_review"]:
        review = True
        rules.append(f"Thin file with {signs} warning signs")

    decision = "Decline" if decline else "Review" if review else "Approve"
    return {"decision": decision, "risk_percent": 100 * risk, "score": round(points), "band": band,
            "interest": INTEREST[band] if decision == "Approve" else None,
            "file_type": "Thin-file" if thin else "Thick-file", "warning_signs": signs,
            "payment_burden_percent": 100 * burden, "rules": rules,
            "reasons": get_reasons(values, push) if decision != "Approve" else [],
            "signals": [{"name": n, "push": p} for n, p in sorted(push.items(), key=lambda x: -abs(x[1]))]}


# ---------- Policy page: the 92,254 hidden applicants, counted in groups ----------
_rows = {name: np.array(values) for name, values in zip(GRID["columns"], zip(*GRID["rows"]))}
AGES = ["Under 30", "30-39", "40-49", "50-59", "60+"]


def step(steps, limit):
    """The position of a limit in the list of steps. Groups after it are over the limit."""
    return min(range(len(steps)), key=lambda i: abs(steps[i] - limit))


def try_policy(policy):
    """What would these rules decide for the hidden applicants, and is it fair?"""
    g = _rows
    band = np.full(len(g["risk"]), 4)
    for number, name in reversed(list(enumerate(["a_max", "b_max", "c_max", "d_max"]))):
        band[g["risk"] <= step(GRID["risk_steps"], policy[name])] = number
    by_band = np.array(["Approve", "Approve", policy["c_decision"], policy["d_decision"], "Decline"])[band]

    decline = ((by_band == "Decline") | (g["late"] > step(GRID["late_steps"], policy["max_late_rate"]))
               | (g["burden"] > step(GRID["burden_steps"], policy["burden_decline"])))
    review = ((by_band == "Review") | (g["burden"] > step(GRID["burden_steps"], policy["burden_review"]))
              | (g["burden"] == -1) | (g["signs"] >= policy["signs_review"]))
    decision = np.where(decline, "Decline", np.where(review, "Review", "Approve"))
    people, bad = g["people"], g["bad"]

    def line(chosen):
        n = int(people[chosen].sum())
        return {"people": n, "percent": 100 * n / int(people.sum()),
                "default_percent": 100 * int(bad[chosen].sum()) / n if n else None}

    def fairness(column, groups):
        table = []
        for name in groups:
            mine, yes = g[column] == name, decision == "Approve"
            good = people - bad
            table.append({"group": name, "approved": 100 * float(people[mine & yes].sum() / people[mine].sum()),
                          "approved_repaid": 100 * float(good[mine & yes].sum() / good[mine].sum())})
        rates = [t["approved"] for t in table]
        return {"groups": table, "ratio": min(rates) / max(rates) if max(rates) else None}

    return {"decisions": {d: line(decision == d) for d in ["Approve", "Review", "Decline"]},
            "bands": [{"band": b, "interest": INTEREST[b], "decision": d, **line(band == i)}
                      for i, (b, d) in enumerate(zip("ABCDE", ["Approve", "Approve", policy["c_decision"],
                                                               policy["d_decision"], "Decline"]))],
            "gender": fairness("gender", ["F", "M"]), "age": fairness("age", AGES)}


# ---------- Overview page ----------
def summary():
    return {**{k: RESULTS[k] for k in ["gini", "risk_groups", "effect_percent", "behaviour_signals", "score_range"]},
            "policy": try_policy(POLICY), "test_people": int(_rows["people"].sum()),
            # From the notebook, section 14.2: the scorecard without the signals most linked to age
            "age_fixes": [{"scorecard": "Our scorecard", "gini": 47.78, "ratio": 0.57},
                          {"scorecard": "Without time in the job", "gini": 46.91, "ratio": 0.67},
                          {"scorecard": "Without external score 1", "gini": 46.32, "ratio": 0.61},
                          {"scorecard": "Without both", "gini": 45.05, "ratio": 0.75}]}
