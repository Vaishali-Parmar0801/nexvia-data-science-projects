"""Rebuild the credit scorecard from the notebook and save it for the portal.

The steps are the same as in Credit_Decisioning.ipynb (sections 4 to 15).
The notebook shows the results. This script saves them as small JSON files:

    scorecard.json     bins, WoE values, points and weights of the scorecard
    policy_grid.json   the hidden 30% of applicants, counted in groups (no IDs)
    credit_results.json  the main results
    test_applicants.json made-up applicants with the answers of the real scorecard

Run:  python export_scorecard.py "<folder with the Home Credit CSV files>" "<output folder>"
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from optbinning import BinningProcess, Scorecard
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

RAW, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

BASIC = ["EXT_SOURCE_1", "EXT_SOURCE_2", "EXT_SOURCE_3", "DAYS_EMPLOYED", "AMT_INCOME_TOTAL",
         "AMT_CREDIT", "PAYMENT_BURDEN", "BUREAU_CNT", "BUREAU_DEBT_MEAN"]
BEHAVIOUR = ["INST_LATE_RATE", "INST_DAYS_LATE_MEAN", "INST_PARTLY_PAID_RATE",
             "PREV_REFUSED_RATE", "CARD_UTILISATION", "POS_EVER_LATE"]
ALL = BASIC + BEHAVIOUR


def build_features():
    """One row per applicant, with the 15 signals the scorecard may use."""
    df = pd.read_csv(RAW / "application_train.csv", usecols=[
        "SK_ID_CURR", "TARGET", "CODE_GENDER", "DAYS_BIRTH", "DAYS_EMPLOYED", "AMT_INCOME_TOTAL",
        "AMT_CREDIT", "AMT_ANNUITY", "EXT_SOURCE_1", "EXT_SOURCE_2", "EXT_SOURCE_3"])
    df["DAYS_EMPLOYED"] = df["DAYS_EMPLOYED"].replace(365243, np.nan)
    df["CODE_GENDER"] = df["CODE_GENDER"].replace("XNA", np.nan)

    bureau = pd.read_csv(RAW / "bureau.csv", usecols=["SK_ID_CURR", "SK_ID_BUREAU", "AMT_CREDIT_SUM_DEBT"])
    bureau = bureau.groupby("SK_ID_CURR").agg(
        BUREAU_CNT=("SK_ID_BUREAU", "nunique"), BUREAU_DEBT_MEAN=("AMT_CREDIT_SUM_DEBT", "mean"))

    previous = pd.read_csv(RAW / "previous_application.csv", usecols=["SK_ID_CURR", "NAME_CONTRACT_STATUS"])
    previous["REFUSED"] = (previous["NAME_CONTRACT_STATUS"] == "Refused").astype(int)
    previous = previous.groupby("SK_ID_CURR").agg(PREV_REFUSED_RATE=("REFUSED", "mean"))

    pos = pd.read_csv(RAW / "POS_CASH_balance.csv", usecols=["SK_ID_CURR", "SK_DPD_DEF"])
    pos = (pos.groupby("SK_ID_CURR")["SK_DPD_DEF"].max() > 0).astype(int).to_frame("POS_EVER_LATE")

    card = pd.read_csv(RAW / "credit_card_balance.csv",
                       usecols=["SK_ID_CURR", "AMT_BALANCE", "AMT_CREDIT_LIMIT_ACTUAL"])
    card = card.groupby("SK_ID_CURR").mean()
    card = (card["AMT_BALANCE"] / card["AMT_CREDIT_LIMIT_ACTUAL"].replace(0, np.nan)).to_frame("CARD_UTILISATION")

    inst = pd.read_csv(RAW / "installments_payments.csv", usecols=[
        "SK_ID_CURR", "DAYS_INSTALMENT", "DAYS_ENTRY_PAYMENT", "AMT_INSTALMENT", "AMT_PAYMENT"])
    inst["DAYS_LATE"] = (inst["DAYS_ENTRY_PAYMENT"] - inst["DAYS_INSTALMENT"]).clip(lower=0)
    inst["LATE"] = (inst["DAYS_LATE"] > 0).astype(int)
    inst["PARTLY"] = (inst["AMT_PAYMENT"] < inst["AMT_INSTALMENT"]).astype(int)
    inst = inst.groupby("SK_ID_CURR").agg(
        INST_LATE_RATE=("LATE", "mean"), INST_DAYS_LATE_MEAN=("DAYS_LATE", "mean"),
        INST_PARTLY_PAID_RATE=("PARTLY", "mean"))

    for table in [bureau, previous, pos, card, inst]:
        df = df.join(table, on="SK_ID_CURR")
    df["BUREAU_CNT"] = df["BUREAU_CNT"].fillna(0)
    df["PAYMENT_BURDEN"] = df["AMT_ANNUITY"] / df["AMT_INCOME_TOTAL"]
    df["THIN_FILE"] = (df["BUREAU_CNT"] <= 1).astype(int)
    df["AGE_BAND"] = pd.cut(-df["DAYS_BIRTH"] / 365.25, [0, 30, 40, 50, 60, 100], right=False,
                            labels=["Under 30", "30-39", "40-49", "50-59", "60+"]).astype(str)
    signs = ((df["INST_LATE_RATE"] > 0.10).astype(int) + (df["INST_PARTLY_PAID_RATE"] > 0.10).astype(int)
             + (df["PREV_REFUSED_RATE"] > 0.10).astype(int) + (df["CARD_UTILISATION"] > 0.70).astype(int))
    df["WARNING_SIGNS"] = signs.where(df["THIN_FILE"] == 1, 0)      # signs count only for thin-file people
    return df


def build_scorecard(train, columns):
    binning = BinningProcess(columns, selection_criteria={"iv": {"min": 0.02}},
                             binning_fit_params={c: {"monotonic_trend": "auto_asc_desc"} for c in columns})
    card = Scorecard(binning_process=binning, estimator=LogisticRegression(max_iter=1000),
                     scaling_method="pdo_odds",
                     scaling_method_params={"pdo": 20, "odds": 50, "scorecard_points": 600})
    return card.fit(train[columns], train["TARGET"], metric_missing="empirical")


def gini(data, column):
    return (2 * roc_auc_score(data["TARGET"], data[column]) - 1) * 100


def save(name, content):
    (OUT / name).write_text(json.dumps(content, indent=1), encoding="utf-8")
    print("saved", name)


df = build_features()
print("features ready", df.shape)
train, test = train_test_split(df, test_size=0.30, stratify=df["TARGET"], random_state=42)
train, test = train.copy(), test.copy()

basic_card, card = build_scorecard(train, BASIC), build_scorecard(train, ALL)
test["BASIC_RISK"] = basic_card.predict_proba(test[BASIC])[:, 1]
test["RISK"] = card.predict_proba(test[ALL])[:, 1]
test["SCORE"] = card.score(test[ALL])
print("scorecards ready")

# ---------- 1. The scorecard as a small table ----------
binning = card.binning_process_
woe_train = binning.transform(train.sample(5000, random_state=42)[ALL], metric="woe", metric_missing="empirical")
detail = card.table(style="detailed")
signals = {}
for name, weight in zip(woe_train.columns, card.estimator_.coef_[0]):
    rows = detail[detail["Variable"] == name]
    bins = rows[~rows["Bin"].astype(str).isin(["Special", "Missing"])]
    missing = rows[rows["Bin"].astype(str) == "Missing"].iloc[0]
    signals[name] = {
        "splits": [float(x) for x in binning.get_binned_variable(name).splits],
        "woe": [float(x) for x in bins["WoE"]], "points": [float(x) for x in bins["Points"]],
        "missing_woe": float(missing["WoE"]), "missing_points": float(missing["Points"]),
        "weight": float(weight), "average_woe": float(woe_train[name].mean())}
save("scorecard.json", {"intercept": float(card.estimator_.intercept_[0]), "signals": signals})


def score_with_table(data):
    """The same calculation the API does. We use it to check the saved table."""
    total, points = np.full(len(data), card.estimator_.intercept_[0]), np.zeros(len(data))
    for name, s in signals.items():
        x = data[name].to_numpy(float)
        i = np.searchsorted(s["splits"], x, side="right")
        i[np.isnan(x)] = 0
        total += s["weight"] * np.where(np.isnan(x), s["missing_woe"], np.array(s["woe"])[i])
        points += np.where(np.isnan(x), s["missing_points"], np.array(s["points"])[i])
    return 1 / (1 + np.exp(-total)), points


risk, points = score_with_table(test)
check = {"applicants_checked": len(test), "largest_risk_difference": float(np.abs(risk - test["RISK"]).max()),
         "largest_score_difference": float(np.abs(points - test["SCORE"]).max())}
print("saved table against the real scorecard:", check)

# ---------- 2. Hidden applicants, counted in groups, for the policy page ----------
risk_edges = [0] + [i / 100 for i in range(1, 31)] + [1]
grid = pd.DataFrame({
    "risk": pd.cut(test["RISK"], risk_edges, labels=False),
    "late": pd.cut(test["INST_LATE_RATE"].fillna(0), [-1, 0.3, 0.4, 0.5, 0.6, 2], labels=False),
    "burden": pd.cut(test["PAYMENT_BURDEN"], [-1, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 1e9],
                     labels=False).fillna(-1).astype(int),
    "signs": test["WARNING_SIGNS"],
    "age": test["AGE_BAND"], "gender": test["CODE_GENDER"].fillna("Unknown"), "bad": test["TARGET"]})
keys = ["risk", "late", "burden", "signs", "age", "gender"]
grid = grid.groupby(keys)["bad"].agg(people="size", bad="sum").reset_index()
save("policy_grid.json", {
    "note": "Counts of the 92,254 hidden test applicants. No IDs and no single records.",
    "risk_steps": risk_edges[1:], "late_steps": [0.3, 0.4, 0.5, 0.6],
    "burden_steps": [0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60],
    "columns": keys + ["people", "bad"], "rows": grid.values.tolist()})
print("groups:", len(grid), "| people:", int(grid["people"].sum()))

# ---------- 3. Main results ----------
thin = test[test["THIN_FILE"] == 1]
woe_test = binning.transform(test[ALL], metric="woe", metric_missing="empirical")
effect = {n: float((s["weight"] * (woe_test[n] - s["average_woe"])).abs().mean()) for n, s in signals.items()}
tenth = pd.qcut(test["RISK"], 10, labels=range(1, 11))
groups = test.groupby(tenth, observed=True).agg(predicted=("RISK", "mean"), actual=("TARGET", "mean")) * 100
save("credit_results.json", {
    "gini": {"all_basic": gini(test, "BASIC_RISK"), "all_full": gini(test, "RISK"),
             "thin_basic": gini(thin, "BASIC_RISK"), "thin_full": gini(thin, "RISK")},
    "score_range": [float(test["SCORE"].min()), float(test["SCORE"].median()), float(test["SCORE"].max())],
    "risk_groups": groups.round(3).to_dict("list"),
    "effect_percent": {n: 100 * v / sum(effect.values()) for n, v in effect.items()},
    "behaviour_signals": BEHAVIOUR, "check": check})
print({k: round(v, 1) for k, v in {
    "all_basic": gini(test, "BASIC_RISK"), "all_full": gini(test, "RISK"),
    "thin_basic": gini(thin, "BASIC_RISK"), "thin_full": gini(thin, "RISK")}.items()})

# ---------- 4. Made-up applicants, scored by the real scorecard, for the API tests ----------
rng = np.random.default_rng(7)
fake = pd.DataFrame({
    "EXT_SOURCE_1": rng.uniform(0.05, 0.95, 200), "EXT_SOURCE_2": rng.uniform(0.01, 0.85, 200),
    "EXT_SOURCE_3": rng.uniform(0.01, 0.9, 200), "DAYS_EMPLOYED": -rng.integers(10, 15000, 200).astype(float),
    "AMT_INCOME_TOTAL": rng.uniform(30_000, 600_000, 200), "AMT_CREDIT": rng.uniform(45_000, 2_000_000, 200),
    "PAYMENT_BURDEN": rng.uniform(0.02, 0.7, 200), "BUREAU_CNT": rng.integers(0, 12, 200).astype(float),
    "BUREAU_DEBT_MEAN": rng.uniform(0, 900_000, 200), "INST_LATE_RATE": rng.uniform(0, 0.8, 200),
    "INST_DAYS_LATE_MEAN": rng.uniform(0, 12, 200), "INST_PARTLY_PAID_RATE": rng.uniform(0, 0.7, 200),
    "PREV_REFUSED_RATE": rng.uniform(0, 1, 200), "CARD_UTILISATION": rng.uniform(0, 1.2, 200),
    "POS_EVER_LATE": rng.integers(0, 2, 200).astype(float)})
fake = fake.mask(rng.random(fake.shape) < 0.2)                       # some values are missing
fake["expected_risk"] = card.predict_proba(fake[ALL])[:, 1]
fake["expected_score"] = card.score(fake[ALL])
save("test_applicants.json", json.loads(fake.to_json(orient="records", double_precision=12)))
