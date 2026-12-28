"""Is the API safe, and does it refuse wrong input?"""
import pytest
from fastapi.testclient import TestClient

import main

client = TestClient(main.app)
KEY = {"X-API-Key": main.DEMO_KEY}
PERSON = {"income": 150000, "loan_amount": 400000, "loan_payment": 20000}


@pytest.mark.parametrize("method, path", [("get", "summary"), ("post", "decision"), ("post", "policy")])
@pytest.mark.parametrize("headers", [{}, {"X-API-Key": "wrong"}, {"X-API-Key": ""}])
def test_credit_needs_the_key(method, path, headers):
    assert getattr(client, method)(f"/api/credit/{path}", headers=headers).status_code == 401


def test_the_key_is_checked_before_the_numbers():
    assert client.post("/api/credit/decision", json={**PERSON, "income": -5}).status_code == 401


def test_private_keys_switch_the_demo_key_off(monkeypatch):
    monkeypatch.setattr(main, "KEYS", ["private-key"])
    assert client.get("/api/credit/summary", headers=KEY).status_code == 401
    assert client.get("/api/credit/summary", headers={"X-API-Key": "private-key"}).status_code == 200


def test_decision():
    r = client.post("/api/credit/decision", headers=KEY, json=PERSON)
    assert r.status_code == 200 and r.json()["decision"] in ("Approve", "Review", "Decline")


@pytest.mark.parametrize("wrong", [{"income": 0}, {"income": -5}, {"external_score_1": 2}, {"late_percent": 101}, {"loan_amount": "abc"}])
def test_wrong_applicant_is_refused(wrong):
    assert client.post("/api/credit/decision", headers=KEY, json={**PERSON, **wrong}).status_code == 422


def test_wrong_policy_is_refused():
    assert client.post("/api/credit/policy", headers=KEY, json={"a_max": 0.2}).status_code == 422
    assert client.post("/api/credit/policy", headers=KEY, json={"burden_review": 0.6}).status_code == 422


def test_demand_pages_answer():
    for path in ["summary", "options", "forecast", "forecast?area=CA", "forecast?area=TX_1&category=FOODS", "example-stock?store=CA_1"]:
        assert client.get(f"/api/demand/{path}").status_code == 200, path
    assert client.get("/api/demand/forecast?area=XX").status_code == 404
    assert client.get("/api/demand/example-stock?store=XX").status_code == 422


def test_scenario_and_orders():
    r = client.post("/api/demand/scenario", json={"store": "CA_1", "service": 99, "demand_change": 20, "extra_days": 2})
    assert r.status_code == 200 and len(r.json()["results"]) == 3
    assert client.post("/api/demand/scenario", json={"store": "CA_1", "service": 100}).status_code == 422
    assert client.post("/api/demand/orders", json={"store": "CA_1", "stock": {"FOODS_1_011": 0}}).json()[0]["order_units"] > 0
    assert client.post("/api/demand/orders", json={"store": "CA_1", "stock": {"NOPE": 1}}).status_code == 422
    assert client.post("/api/demand/orders", json={"store": "CA_1", "stock": {"FOODS_1_011": -1}}).status_code == 422
