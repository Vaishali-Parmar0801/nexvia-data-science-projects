"""DemandPulse: forecast, stock rules, simulation and purchase orders.

The formulas are the same as in Hierarchical_Forecasting_Optimization.ipynb (parts 9 to 11).
"""
import csv
import math
from pathlib import Path
from statistics import NormalDist

import numpy as np

DATA = Path(__file__).parent / "data"

# The assumptions of the notebook (part 10.1)
HOLDING_RATE = 0.25      # holding cost per year, as a share of the product's cost
COST_RATIO = 0.70        # a product costs 70% of its price, so the profit is 30%
SPACE_LIMIT = 0.90       # the new rule may use 90% of the space of the old rule
ORDER_COST = 1.0         # dollars per order


def read_csv(name):
    with open(DATA / name, newline="", encoding="utf-8") as file:
        return list(csv.DictReader(file))


# ---------- Load the files once, when the API starts ----------
policy_rows = read_csv("inventory_policy.csv")
STORE = np.array([r["store_id"] for r in policy_rows])
ITEM = np.array([r["item_id"] for r in policy_rows])
CATEGORY = np.array([r["cat_id"] for r in policy_rows])


def column(name):
    return np.array([float(r[name]) for r in policy_rows])


DAILY, ERROR, PRICE = column("daily_forecast"), column("forecast_error"), column("price")
LEAD, LEAD_CHANGE = column("delivery_days"), column("delivery_days_change")
SPACE, CASE, RECENT = column("space_per_unit"), column("case_size"), column("avg_sales_28_days")
RECENT = np.round(RECENT * 28) / 28                  # the file is rounded, so make it the exact average again
HOLDING = HOLDING_RATE * COST_RATIO * PRICE          # dollars per unit per year

forecast_rows = read_csv("forecast_results.csv")
DATES = sorted({r["date"] for r in forecast_rows})
_place = {(s, i): n for n, (s, i) in enumerate(zip(STORE, ITEM))}
_day = {d: n for n, d in enumerate(DATES)}
ACTUAL, LAST_WEEK, MINT = (np.zeros((len(STORE), len(DATES))) for _ in range(3))
for r in forecast_rows:
    spot = _place[(r["store_id"], r["item_id"])], _day[r["date"]]
    ACTUAL[spot], LAST_WEEK[spot], MINT[spot] = (
        float(r["actual_sales"]), float(r["repeat_last_week"]), float(r["mint_forecast"]))

WEEKLY = [(r["store_id"], r["cat_id"], r["week"], float(r["units"])) for r in read_csv("weekly_sales.csv")]
STORES = sorted(set(STORE.tolist()))


def pick(area="ALL", category="ALL", item="ALL"):
    """True for every product-store that belongs to the choice. Area is ALL, a state or a store."""
    chosen = np.ones(len(STORE), dtype=bool)
    if area != "ALL":
        chosen &= np.char.startswith(STORE, area + "_") if len(area) == 2 else STORE == area
    if category != "ALL":
        chosen &= CATEGORY == category
    if item != "ALL":
        chosen &= ITEM == item
    return chosen


def rmse(real, forecast):
    return float(np.sqrt(np.mean((real - forecast) ** 2)))


# ---------- Page 1: overview ----------
def summary():
    policies = []
    for r in read_csv("simulation_results.csv"):
        row = {k: (v if k == "policy" else float(v)) for k, v in r.items()}
        row["total_cost_yr"] = row["holding_cost_yr"] + row["ordering_cost_yr"] + row["lost_profit_yr"]
        policies.append(row)
    real, old, mint = ACTUAL.sum(0), LAST_WEEK.sum(0), MINT.sum(0)
    return {"policies": policies, "product_stores": len(STORE), "products": len(set(ITEM)),
            "stores": len(STORES), "first_day": DATES[0], "last_day": DATES[-1],
            "rmse_last_week": rmse(real, old), "rmse_mint": rmse(real, mint)}


def options():
    items = sorted(set(zip(CATEGORY.tolist(), ITEM.tolist())))
    return {"stores": STORES, "states": sorted({s[:2] for s in STORES}),
            "categories": sorted(set(CATEGORY.tolist())),
            "items": [{"category": c, "item": i} for c, i in items]}


# ---------- Page 2: demand forecast ----------
def forecast(area, category, item):
    chosen = pick(area, category, item)
    if not chosen.any():
        return None
    real, old, mint = ACTUAL[chosen].sum(0), LAST_WEEK[chosen].sum(0), MINT[chosen].sum(0)
    history = {}
    if item == "ALL":                       # the weekly file has stores and categories, not products
        for store, cat, week, units in WEEKLY:
            if (area in ("ALL", store) or store.startswith(area + "_")) and category in ("ALL", cat):
                history[week] = history.get(week, 0) + units
    error_mint, error_old = rmse(real, mint), rmse(real, old)
    return {"dates": DATES, "actual": real.tolist(), "last_week": old.tolist(), "mint": mint.tolist(),
            "rmse_mint": error_mint, "rmse_last_week": error_old,
            "better_percent": 100 * (1 - error_mint / error_old) if error_old else None,
            "average_day": float(real.mean()), "total_actual": float(real.sum()),
            "total_mint": float(mint.sum()), "product_stores": int(chosen.sum()),
            "history": [{"week": w, "units": round(u, 1)} for w, u in sorted(history.items())]}


# ---------- Stock rules (notebook part 10) ----------
def stock_rules(chosen, service=95.0, order_cost=ORDER_COST, demand_change=0.0, extra_days=0.0):
    """Safety stock, reorder point and order size for the chosen product-stores."""
    z = NormalDist().inv_cdf(service / 100)
    grow = 1 + demand_change / 100
    daily, error, lead = DAILY[chosen] * grow, ERROR[chosen] * grow, LEAD[chosen] + extra_days
    space, case, holding, store = SPACE[chosen], CASE[chosen], HOLDING[chosen], STORE[chosen]

    safety = z * np.sqrt(lead * error**2 + daily**2 * LEAD_CHANGE[chosen]**2)
    reorder_point = daily * lead + safety

    # Space of each store: 90% of what the old rule needs. A store does not grow when demand does,
    # so this always uses the normal demand and delivery time.
    recent = RECENT[chosen]
    old_stock = np.clip(21 * recent - recent * (LEAD[chosen] + 3.5), 0, None)
    order_size, fits = np.zeros(len(daily)), True

    for name in np.unique(store):
        g = store == name
        limit = SPACE_LIMIT * (space[g] * old_stock[g]).sum()

        def size(extra):
            """Best order size. A higher 'extra' makes space expensive, so orders get smaller."""
            return np.clip(np.sqrt(2 * 365 * daily[g] * order_cost / (holding[g] + extra * space[g])), 1, None)

        def too_big(extra):
            return (space[g] * (size(extra) / 2 + safety[g])).sum() > limit

        low, high = 0.0, 1e6
        if not too_big(0):
            high = 0.0                       # the best size already fits
        elif too_big(high):
            fits = False                     # even the smallest orders do not fit
        else:
            for _ in range(100):             # halve the range until we find the right value
                middle = (low + high) / 2
                low, high = (middle, high) if too_big(middle) else (low, middle)
        order_size[g] = np.clip(np.floor(size(high) / case[g]), 1, None) * case[g]

    return {"safety": safety, "reorder_point": reorder_point, "order_size": order_size, "fits": fits}


# ---------- Simulation (notebook part 11) ----------
def random_world(chosen, demand_change=0.0, extra_days=0.0, paths=100, days=210, seed=42):
    """The customers and the delivery times of every day. All plans get the same ones, so it is fair."""
    rng, rng_lead = np.random.default_rng(seed), np.random.default_rng(seed + 1)
    real = ACTUAL[chosen] * (1 + demand_change / 100)
    n, item_id = len(real), np.arange(len(real))
    lead_mean, lead_change = LEAD[chosen] + extra_days, LEAD_CHANGE[chosen]
    for _ in range(days):                            # each day takes one random real day of the 28
        demand = real[item_id, rng.integers(0, real.shape[1], (paths, n))]
        lead = np.clip(np.rint(rng_lead.normal(lead_mean, lead_change, (paths, n))), 1, 14).astype(np.int16)
        yield demand, lead


def simulate(chosen, world, reorder_point=None, order_size=None, fill_up_to=None, order_cost=ORDER_COST, warmup=28):
    """Play the shop day by day. Give reorder_point + order_size (new rule) or fill_up_to (old rule)."""
    n = int(chosen.sum())
    new_rule = fill_up_to is None
    start = reorder_point + order_size if new_rule else fill_up_to

    demand_sum = lost_sum = stock_sum = orders = 0
    empty_days = days = 0
    stock = None

    for t, (demand, lead) in enumerate(world):
        if stock is None:
            paths = len(demand)
            stock = np.tile(start, (paths, 1)).astype(float)
            on_truck = np.zeros((15, paths, n))      # orders that arrive in the next days
            on_order = np.zeros((paths, n))
        slot = t % 15
        stock += on_truck[slot]                      # 1. trucks arrive
        on_order -= on_truck[slot]
        on_truck[slot] = 0

        sold = np.minimum(stock, demand)             # 2. customers buy
        lost = demand - sold
        stock -= sold
        position = stock + on_order

        if new_rule:                                 # 3. the store orders
            quantity = np.where(position <= reorder_point,
                                (np.floor((reorder_point - position) / order_size) + 1) * order_size, 0)
        elif t % 7 == 0:
            quantity = np.maximum(fill_up_to - position, 0)
        else:
            quantity = np.zeros_like(position)
        path, item = np.nonzero(quantity)            # put the orders on the truck
        on_truck[(t + lead[path, item]) % 15, path, item] += quantity[path, item]
        on_order += quantity

        if t >= warmup:                              # 4. count, after the stock has settled
            days += 1
            demand_sum += demand.sum()
            lost_sum = lost_sum + lost.sum(0)
            empty_days += (lost > 1e-9).sum()
            stock_sum = stock_sum + stock.sum(0)
            orders += (quantity > 0).sum()

    year = 365 / (days * paths)
    holding = float((stock_sum / (days * paths) * HOLDING[chosen]).sum())
    ordering = float(orders * year * order_cost)
    lost_profit = float((lost_sum * year * (1 - COST_RATIO) * PRICE[chosen]).sum())
    return {"empty_shelf_percent": float(100 * empty_days / (days * paths * n)),
            "demand_served_percent": float(100 * (1 - lost_sum.sum() / demand_sum)) if demand_sum else 100.0,
            "lost_units": float(lost_sum.sum() * year), "holding_cost": holding,
            "ordering_cost": ordering, "lost_profit": lost_profit,
            "total_cost": holding + ordering + lost_profit}


# ---------- Page 3: what-if scenarios ----------
def scenario(store, service, order_cost, demand_change, extra_days, plan_updated, paths=100):
    """The old rule, the normal plan and the planner's own plan, all in the same situation."""
    chosen = pick(store)
    world = list(random_world(chosen, demand_change, extra_days, paths))
    normal = stock_rules(chosen)
    known = {"demand_change": demand_change, "extra_days": extra_days} if plan_updated else {}
    mine = stock_rules(chosen, service, order_cost, **known)

    def new(rules):
        return simulate(chosen, world, np.ceil(rules["reorder_point"]), rules["order_size"], order_cost=order_cost)

    same = all(np.array_equal(normal[k], mine[k]) for k in ("reorder_point", "order_size"))
    normal_result = new(normal)
    return {"results": [
        {"name": "Old rule", **simulate(chosen, world, fill_up_to=21 * RECENT[chosen], order_cost=order_cost)},
        {"name": "Normal plan (95%)", **normal_result},
        {"name": "Your plan", **(normal_result if same else new(mine))}],
        "average_safety_stock": float(mine["safety"].mean()),
        "average_order_size": float(mine["order_size"].mean()), "fits_in_store": mine["fits"]}


# ---------- Page 4: purchase orders ----------
def example_stock(store):
    """Made-up stock, because the data does not say how much stock the stores have."""
    chosen = pick(store)
    rules = stock_rules(chosen)
    top = np.ceil(rules["reorder_point"]) + rules["order_size"]
    share = np.random.default_rng(STORES.index(store)).uniform(0.05, 1, chosen.sum())
    return {i: int(v) for i, v in zip(ITEM[chosen], np.floor(top * share))}


def purchase_orders(store, service, stock, on_order):
    chosen = pick(store)
    rules = stock_rules(chosen, service)
    lines = []
    for n, place in enumerate(np.flatnonzero(chosen)):
        item = str(ITEM[place])
        if item not in stock:
            continue
        point, size = math.ceil(rules["reorder_point"][n]), int(rules["order_size"][n])
        have, coming = stock[item], on_order.get(item, 0)
        position = have + coming
        units = (math.floor((point - position) / size) + 1) * size if position <= point else 0
        cost = COST_RATIO * float(PRICE[place])
        lines.append({"item": item, "category": str(CATEGORY[place]), "stock": have, "on_order": coming,
                      "reorder_point": point, "daily_forecast": float(DAILY[place]),
                      "days_left": have / float(DAILY[place]) if DAILY[place] > 0 else None,
                      "order_units": units, "case_size": int(CASE[place]),
                      "order_cases": units // int(CASE[place]), "unit_cost": round(cost, 2),
                      "order_cost": round(units * cost, 2), "delivery_days": int(LEAD[place])})
    return lines
