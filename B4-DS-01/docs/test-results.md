# DemandPulse: test results

All results use the last 28 days (25 April to 22 May 2016). The model never saw these days.

## 1. Forecast accuracy

RMSE is the typical size of a mistake, in units per day. Big mistakes count more. **Lower is better.**

| Level | Repeat last week | Base (AutoETS) | Bottom-Up | MinT | MinT compared with last week |
|---|---|---|---|---|---|
| Total | 173.13 | 156.29 | 153.77 | **152.75** | 11.8% smaller |
| State | 76.66 | 75.45 | 73.51 | **72.22** | 5.8% smaller |
| Store | 32.00 | **27.02** | 27.44 | 27.05 | 15.5% smaller |
| Store and category | 17.10 | 13.19 | 12.97 | **12.88** | 24.7% smaller |
| Store and department | 10.54 | 8.15 | 8.24 | **8.14** | 22.8% smaller |
| Product in a store | 1.72 | 1.31 | 1.31 | **1.31** | 23.5% smaller |

- MinT is the best on 5 of 6 levels, but its lead over Base is small. With MAE, Bottom-Up is a little better at the total and state levels.
- In total, MinT forecast 57,709 units and 59,363 were sold. That is 2.8% too low.
- The error is 6% of sales for the total, but 67% for a single product on a single day. That is why every product needs safety stock.

## 2. Is it also good in other months?

RMSE compared with Base (Base = 100). Under 100 is better than Base.

| Level | 25 Apr - 22 May | 28 Mar - 24 Apr | 29 Feb - 27 Mar |
|---|---|---|---|
| Total | 97.7 | 106.9 | 93.9 |
| State | 95.7 | 91.9 | 92.5 |
| Store | 100.1 | 100.0 | 99.6 |
| Store and category | 97.7 | 99.9 | 99.7 |
| Store and department | 99.9 | 98.9 | 99.8 |
| Product in a store | 99.9 | 100.0 | 100.0 |

MinT was the best of all methods 15 times out of 18.

![Three test months](../Charts/17_three_test_months.png)

## 3. Do the levels add up?

Biggest difference between the total and the sum of the stores, on one day:

| Method | Difference |
|---|---|
| Base (separate forecasts) | 29.48 units |
| Bottom-Up | 0 |
| MinT | 0 |

## 4. Simulation of the stock rules

1,400 product-store pairs, 182 days, 100 times. Costs are per year and use our assumptions.

| | Old rule | New 95% | New 99% |
|---|---|---|---|
| Days with an empty shelf | 2.96% | **0.67%** | 0.44% |
| Demand served | 96.29% | **98.65%** | 99.18% |
| Lost units per year | 28,728 | 10,440 | 6,362 |
| Ordering cost | $59,481 | $28,972 | $38,863 |
| Holding cost | $15,357 | $12,826 | $12,953 |
| Lost profit | $30,929 | $11,294 | $6,958 |
| **Total cost** | $105,766 | **$53,092** | $58,775 |

**Is this fair to the old rule?** The new rule orders full cases, and the old rule may order single units. With full cases, the old rule improves to 1.92% empty-shelf days and $89,306 per year. The new 95% rule is still clearly better.

**Does the order cost change the answer?** We used $1 per order.

| Cost of one order | Old rule | New 95% | New 99% |
|---|---|---|---|
| $0.10 | $52,234 | $27,017 | **$23,798** |
| $0.25 | $61,156 | $31,363 | **$29,628** |
| $0.50 | $76,026 | **$38,606** | $39,343 |
| $1.00 | $105,766 | **$53,092** | $58,775 |
| $2.00 | $165,247 | **$82,064** | $97,638 |

Below about $0.43 per order, the 99% rule is cheaper. The new rules always beat the old one.

## 5. Ideas we tested

| Idea | Difference | p-value | Result |
|---|---|---|---|
| SNAP days sell more (California) | +4.8% | 0.002 | Real |
| SNAP days sell more (Texas) | +7.5% | < 0.001 | Real |
| SNAP days sell more (Wisconsin) | +17.7% | < 0.001 | Real |
| Weekends sell more | +31.5% | < 0.001 | Real |
| Event days are different | -2.4% | 0.257 | Not proven |
| A lower price sells more | +2.2% | 0.757 | Not proven |

## 6. SQL check

On 28 December 2026 we ran the full SQL file on an empty PostgreSQL 18 database, with the real CSV files.

- All 5 files were imported, with the right columns and row counts (1,058,400 daily sales rows).
- All 34 statements after the import ran without an error.
- The answers match the notebook. Examples: 1,401,909 training units, RMSE 173.13 and 152.75, and costs of $105,766, $53,092 and $58,775.
- SQL works out the 95% safety stock again. The biggest difference from Python is 0.008 units.

## 7. Portal tests

10 automatic tests check the DemandPulse part of the portal, and all pass. They compare its stock rules, simulation costs and results with the notebook. See the [portal README](../../portal/README.md#tests).

```
cd portal/backend
.venv\Scripts\python -m pytest tests/test_demand.py
```
