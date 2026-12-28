"""Does the portal give the same numbers as the DemandPulse notebook?"""
import numpy as np
import pytest

import demand

SAVED = {p["policy"]: p for p in demand.summary()["policies"]}
ALL = demand.pick()


def test_stock_rules_match_the_notebook():
    for level in (95, 99):
        rules = demand.stock_rules(ALL, level)
        assert np.allclose(rules["safety"], demand.column(f"safety_stock_{level}"), atol=1e-4)
        assert np.allclose(rules["reorder_point"], demand.column(f"reorder_point_{level}"), atol=1e-4)
        assert (rules["order_size"] == demand.column(f"order_qty_{level}")).all()


def test_forecast_error_matches_the_notebook():
    s = demand.summary()
    assert round(s["rmse_last_week"], 1) == 173.1 and round(s["rmse_mint"], 1) == 152.8


@pytest.mark.parametrize("name", ["Old rule", "New 95%", "New 99%"])
def test_simulation_matches_the_notebook(name):
    if name == "Old rule":
        r = demand.simulate(ALL, demand.random_world(ALL), fill_up_to=21 * demand.RECENT)
    else:
        rules = demand.stock_rules(ALL, 95 if "95" in name else 99)
        r = demand.simulate(ALL, demand.random_world(ALL), np.ceil(rules["reorder_point"]), rules["order_size"])
    saved = SAVED[name]
    assert r["empty_shelf_percent"] == pytest.approx(saved["stockout_days_percent"], abs=0.001)
    assert r["demand_served_percent"] == pytest.approx(saved["fill_rate_percent"], abs=0.001)
    assert r["total_cost"] == pytest.approx(saved["total_cost_yr"], abs=1)


def test_history_has_every_training_unit():
    assert sum(w["units"] for w in demand.forecast("ALL", "ALL", "ALL")["history"]) == pytest.approx(1_401_909, abs=5)


def test_levels_add_up():
    stores = sum(demand.forecast(s, "ALL", "ALL")["total_mint"] for s in demand.STORES)
    assert stores == pytest.approx(demand.forecast("ALL", "ALL", "ALL")["total_mint"])


def test_orders_are_full_cases_and_only_when_stock_is_low():
    for store in demand.STORES:
        for line in demand.purchase_orders(store, 95, demand.example_stock(store), {}):
            assert line["order_units"] % line["case_size"] == 0
            assert (line["order_units"] > 0) == (line["stock"] <= line["reorder_point"])
            if line["order_units"]:
                assert line["stock"] + line["order_units"] > line["reorder_point"]


def test_units_on_the_way_stop_a_second_order():
    item = "FOODS_3_252"
    assert demand.purchase_orders("CA_3", 95, {item: 0}, {})[0]["order_units"] > 0
    assert demand.purchase_orders("CA_3", 95, {item: 0}, {item: 500})[0]["order_units"] == 0


def test_what_if_goes_the_right_way():
    def run(**change):
        settings = {"store": "CA_1", "service": 95, "order_cost": 1, "demand_change": 0, "extra_days": 0, "plan_updated": True}
        return demand.scenario(**{**settings, **change}, paths=30)["results"]

    normal = run()[2]
    assert run()[1]["total_cost"] == normal["total_cost"]                           # no change: the same plan
    assert run(service=99)[2]["empty_shelf_percent"] < normal["empty_shelf_percent"]
    assert run(order_cost=2)[2]["total_cost"] > normal["total_cost"]
    surprise = run(demand_change=50, plan_updated=False)[2]
    known = run(demand_change=50, plan_updated=True)[2]
    assert known["empty_shelf_percent"] < surprise["empty_shelf_percent"]
