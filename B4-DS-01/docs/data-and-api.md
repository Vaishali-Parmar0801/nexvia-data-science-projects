# DemandPulse: data and API

## Source data

Walmart M5, from [Kaggle](https://www.kaggle.com/competitions/m5-forecasting-accuracy/data). The data belongs to its owners, and the Kaggle rules apply.

| File | What it has |
|---|---|
| `sales_train_evaluation.csv` | Units sold per day: 30,490 product-store rows, 1,941 days (29 January 2011 to 22 May 2016) |
| `calendar.csv` | Dates, events and SNAP days: 1,969 days |
| `sell_prices.csv` | The price of each product, per store and week |

## Cleaning steps

| Step | Result |
|---|---|
| Choose 140 products x 10 stores | 1,400 rows. 20 products per department, chosen at random with a fixed seed (42) |
| Keep the days from 28 April 2014, one row per day | 1,058,400 rows, no missing prices |
| Fill empty events with "none" | Empty means "no event that day" |
| Add a SNAP flag for the state of the store | SNAP is the US food-aid programme |
| Repair Christmas | 2,800 rows (0.3%). Stores are closed, so we use the average of the same weekday one week before and after |
| Hide the last 28 days | 1,401,909 units for training, 59,363 units for the test |

## Result files

**`forecast_results.csv`**: 39,200 rows, one per product, store and test day

| Column | Meaning |
|---|---|
| `store_id`, `item_id`, `date` | Which product, where and when |
| `actual_sales` | Units really sold |
| `repeat_last_week` | The simple forecast we compare with |
| `mint_forecast` | Our forecast |

**`inventory_policy.csv`**: 1,400 rows, one per product and store

| Column | Meaning |
|---|---|
| `daily_forecast`, `forecast_error` | Expected units per day and the typical mistake |
| `price` | Dollars |
| `delivery_days`, `delivery_days_change` | Average delivery time and its normal change |
| `space_per_unit`, `case_size` | Cubic feet and units in one case |
| `safety_stock_95`, `reorder_point_95` | Stock rule for 95% service. The `_99` columns are for 99% |
| `eoq` | Best order size without a space limit |
| `order_qty_95`, `order_qty_99` | Order size that fits in the store, in full cases |
| `avg_sales_28_days` | Used by the old rule |

**`simulation_results.csv`**: 3 rows, one per rule, with demand served, empty-shelf days, lost units and the three costs per year.

**`weekly_sales.csv`** (in the portal): 3,120 rows, units per store, category and week.

## Assumptions

The M5 data does not have these numbers. They are **our assumptions**, not real Walmart values.

| Assumption | Value |
|---|---|
| Cost of a product | 70% of its price, so the profit on one unit is 30% of the price |
| Holding cost per year | 25% of the product's cost |
| Cost of placing one order | $1 |
| Delivery time (average ± normal change) | FOODS 3 ± 1 days, HOUSEHOLD 5 ± 1.5, HOBBIES 7 ± 2 |
| Space per unit (cubic feet) | FOODS 0.06, HOUSEHOLD 0.20, HOBBIES 0.12 |
| Units in one case | FOODS 6, HOUSEHOLD 4, HOBBIES 2 |
| Storage limit | 90% of the space that the old rule needs |
| Old rule | Every week, order enough for 3 weeks of sales |

## API

These addresses need no key. Interactive documentation: `/api/docs` on the running portal.

| Address | What you send | What you get |
|---|---|---|
| `GET /api/demand/summary` | Nothing | The main results |
| `GET /api/demand/options` | Nothing | All stores, categories and products |
| `GET /api/demand/forecast` | `area` (`ALL`, a state or a store), `category`, `item` | Real sales, forecast and error for 28 days |
| `POST /api/demand/scenario` | The settings below | Costs and empty-shelf days of 3 plans |
| `GET /api/demand/example-stock` | `store` | Example stock for each product |
| `POST /api/demand/orders` | `store`, `service`, `stock`, `on_order` | What to order: units, cases and cost |

**Scenario settings**

| Field | Allowed values | Normal value |
|---|---|---|
| `store` | For example `CA_1` | Must be given |
| `service` | 80 to 99.9 (percent) | 95 |
| `order_cost` | 0.1 to 20 (dollars) | 1 |
| `demand_change` | -50 to 100 (percent) | 0 |
| `extra_days` | -2 to 4 | 0 |
| `plan_updated` | `true` or `false` | `true` |

**Example**

```
curl -X POST http://localhost:8000/api/demand/scenario -H "Content-Type: application/json" -d "{\"store\": \"CA_1\", \"service\": 95}"
```

**Errors:** 404 when no product fits the choice, and 422 when a value is wrong, for example a service level of 100.
