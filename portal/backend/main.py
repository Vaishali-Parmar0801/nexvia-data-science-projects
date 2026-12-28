"""The API of the portal (FastAPI).

/api/demand/...   DemandPulse, open
/api/credit/...   CreditLens, needs the header  X-API-Key: <key>
/api/docs         interactive documentation
"""
import json
import logging
import os
import secrets
import uuid
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Security
from fastapi.security import APIKeyHeader
from pydantic import BaseModel, Field, model_validator

import credit
import demand

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("portal")

app = FastAPI(title="Nexvia portal API", version="1.0.0", docs_url="/api/docs", openapi_url="/api/openapi.json",
              description="DemandPulse (demand and stock planning) and CreditLens (credit decisions).")

# ---------- Security ----------
# Set API_KEYS on the server (comma separated) to use private keys.
# Without it the API runs in demo mode with a public key. That is fine here: there is no personal data behind it.
DEMO_KEY = "nexvia-demo"
KEYS = [k.strip() for k in os.getenv("API_KEYS", "").split(",") if k.strip()]
DEMO_MODE = not KEYS
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def check_key(key: str | None = Security(api_key_header)):
    sent = (key or "").encode()
    # compare_digest always takes the same time, so nobody can guess a key letter by letter
    if not any([secrets.compare_digest(sent, k.encode()) for k in (KEYS or [DEMO_KEY])]):
        raise HTTPException(401, "The access key is missing or wrong")


secured = [Depends(check_key)]


@app.get("/api/health")
def health():
    return {"status": "ok", "demo_mode": DEMO_MODE, "demo_key": DEMO_KEY if DEMO_MODE else None}


# ---------- DemandPulse ----------
Store = Literal[tuple(demand.STORES)]


class Scenario(BaseModel):
    store: Store
    service: float = Field(95, ge=80, le=99.9, description="Service level in percent")
    order_cost: float = Field(1, ge=0.1, le=20, description="Dollars per order")
    demand_change: float = Field(0, ge=-50, le=100, description="Change in demand, in percent")
    extra_days: int = Field(0, ge=-2, le=4, description="Extra delivery days")
    plan_updated: bool = Field(True, description="Does your plan already know about the change?")


class Orders(BaseModel):
    store: Store
    service: float = Field(95, ge=80, le=99.9)
    stock: dict[str, int] = Field(max_length=500, description="Units in the store, for each product")
    on_order: dict[str, int] = Field(default={}, max_length=500, description="Units already on the way")

    @model_validator(mode="after")
    def check(self):
        numbers = [*self.stock.values(), *self.on_order.values()]
        if any(n < 0 or n > 1_000_000 for n in numbers):
            raise ValueError("Stock must be between 0 and 1,000,000")
        unknown = sorted((set(self.stock) | set(self.on_order)) - set(demand.ITEM.tolist()))
        if unknown:
            raise ValueError(f"Unknown products: {', '.join(unknown[:5])}")
        return self


@app.get("/api/demand/summary")
def demand_summary():
    return demand.summary()


@app.get("/api/demand/options")
def demand_options():
    return demand.options()


@app.get("/api/demand/forecast")
def demand_forecast(area: str = "ALL", category: str = "ALL", item: str = "ALL"):
    result = demand.forecast(area, category, item)
    if result is None:
        raise HTTPException(404, "No product fits this choice")
    return result


@app.post("/api/demand/scenario")
def demand_scenario(s: Scenario):
    return demand.scenario(**s.model_dump())


@app.get("/api/demand/example-stock")
def demand_example_stock(store: Store):
    return demand.example_stock(store)


@app.post("/api/demand/orders")
def demand_orders(o: Orders):
    return demand.purchase_orders(o.store, o.service, o.stock, o.on_order)


# ---------- CreditLens ----------
Share = Field(None, ge=0, le=100, description="Percent. Leave empty if there is no record")
External = Field(None, ge=0, le=1, description="0 to 1. Leave empty if it is missing")


class Applicant(BaseModel):
    income: float = Field(gt=0, le=1e9)
    loan_amount: float = Field(gt=0, le=1e9)
    loan_payment: float = Field(gt=0, le=1e9)
    years_in_job: float | None = Field(None, ge=0, le=70)
    external_score_1: float | None = External
    external_score_2: float | None = External
    external_score_3: float | None = External
    bureau_loans: int = Field(0, ge=0, le=500)
    bureau_debt: float | None = Field(None, ge=-1e9, le=1e9, description="Average debt per loan with other lenders")
    late_percent: float | None = Share
    days_late: float | None = Field(None, ge=0, le=5000, description="Average days late")
    parts_percent: float | None = Share
    refused_percent: float | None = Share
    card_use_percent: float | None = Field(None, ge=0, le=1000)


class Policy(BaseModel):
    a_max: float = Field(0.03, ge=0.01, le=0.30)
    b_max: float = Field(0.06, ge=0.01, le=0.30)
    c_max: float = Field(0.10, ge=0.01, le=0.30)
    d_max: float = Field(0.16, ge=0.01, le=0.30)
    c_decision: Literal["Approve", "Review", "Decline"] = "Approve"
    d_decision: Literal["Approve", "Review", "Decline"] = "Review"
    max_late_rate: Literal[0.3, 0.4, 0.5, 0.6] = 0.5
    burden_review: Literal[0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6] = 0.35
    burden_decline: Literal[0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6] = 0.5
    signs_review: int = Field(2, ge=1, le=5, description="5 means: this rule is off")

    @model_validator(mode="after")
    def check(self):
        if not self.a_max < self.b_max < self.c_max < self.d_max:
            raise ValueError("The band limits must go up from A to D")
        if self.burden_review > self.burden_decline:
            raise ValueError("The review limit cannot be higher than the decline limit")
        return self


@app.get("/api/credit/summary", dependencies=secured)
def credit_summary():
    return credit.summary()


@app.post("/api/credit/decision", dependencies=secured)
def credit_decision(a: Applicant):
    def share(value):
        return None if value is None else value / 100

    values = {"EXT_SOURCE_1": a.external_score_1, "EXT_SOURCE_2": a.external_score_2,
              "EXT_SOURCE_3": a.external_score_3, "AMT_CREDIT": a.loan_amount,
              "DAYS_EMPLOYED": None if a.years_in_job is None else -a.years_in_job * 365.25,
              "BUREAU_DEBT_MEAN": a.bureau_debt, "INST_LATE_RATE": share(a.late_percent),
              "INST_DAYS_LATE_MEAN": a.days_late, "INST_PARTLY_PAID_RATE": share(a.parts_percent),
              "PREV_REFUSED_RATE": share(a.refused_percent), "CARD_UTILISATION": share(a.card_use_percent)}
    result = credit.decide(values, a.loan_payment / a.income, a.bureau_loans)
    result["request_id"] = uuid.uuid4().hex[:12]
    # Keep a record of the decision, without the applicant's details
    log.info(json.dumps({"event": "credit_decision", **{k: result[k] for k in ["request_id", "decision", "band"]}}))
    return result


@app.post("/api/credit/policy", dependencies=secured)
def credit_policy(p: Policy):
    return credit.try_policy(p.model_dump())
