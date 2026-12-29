# DemandPulse (B4-DS-01)

**One agreed demand forecast for 10 Walmart stores, turned into an order rule for every product.**

Forecasts made separately for products, stores and states do not agree with each other. And a forecast alone does not tell a store when to order, or how much. This project goes from raw sales data to one forecast that adds up on every level, then to a stock rule, and tests that rule against the old one.

## Main results

| | Old rule | New rule (95%) | New rule (99%) |
|---|---|---|---|
| Days with an empty shelf | 2.96% | **0.67%** | 0.44% |
| Demand served | 96.3% | **98.7%** | 99.2% |
| Total cost per year | $105,766 | **$53,092** | $58,775 |

- **Forecast:** at the total level, the error is 11.8% smaller than "repeat last week" (RMSE 173.1 → 152.8). In 3 test months and 6 levels, our method (MinT) was the best 15 times out of 18.
- **Our advice:** start with the 95% rule. The 99% rule sells more, but each extra unit costs $2.46 and earns only $1.06.

The costs are assumptions, so the dollars show which rule is better. They are not real savings.

![Total cost of the three rules](Charts/21_total_cost.png)

## How it works

```mermaid
flowchart LR
    A[Walmart M5 data] --> B[Sample and clean<br/>140 products x 10 stores]
    B --> C[Explore and test ideas]
    B --> D[Forecast 1,514 series<br/>on 6 levels]
    D --> E[MinT: make all<br/>levels add up]
    E --> F[Safety stock, reorder point<br/>and order size]
    F --> G[Simulation<br/>new rule against old rule]
    E --> H[Portal]
    F --> H
```

1. **Forecast.** AutoETS forecasts the next 28 days for every product, department, category, store, state and the total.
2. **Reconcile.** MinT changes the forecasts a little, so all levels add up. Bottom-Up is the comparison.
3. **Stock rule.** Every product in every store gets a safety stock, a reorder point and an order size. The rule covers delivery times, 95% or 99% service, full cases and the storage space of the store.
4. **Simulation.** We play 182 days, 100 times. All rules get the same customers and the same deliveries.

More detail: [architecture](docs/architecture.md), [data and API](docs/data-and-api.md), [test results](docs/test-results.md).

## What is in this folder

| File or folder | What it is |
|---|---|
| `Hierarchical_Forecasting_Optimization.ipynb` | The full analysis, with results |
| `Hierarchical_Forecasting_Optimization.sql` | Checks the data and answers 19 business questions in PostgreSQL |
| `Hierarchical_Forecasting_Presentation.pdf` | The slides |
| `Charts/` | 21 charts from the notebook |
| `Output/` | Result tables |
| `sql_data/` | Three result files for SQL and the portal |
| `scripts/export_portal_data.py` | Makes the small data files for the portal |
| `docs/` | Architecture, data and API, test results |

The interactive planner is in [`../portal`](../portal/README.md). It shows the forecast, runs what-if scenarios and exports purchase orders.

## Run it yourself

You need Python 3.13. Use a separate environment for each project.

1. Download the data from [Kaggle: M5 Forecasting - Accuracy](https://www.kaggle.com/competitions/m5-forecasting-accuracy/data). You need a free account and must accept the rules.
2. In this folder, make two new folders: `Raw_Data` and `Proceed_Data`. Put the CSV files in `Raw_Data`.
3. Install the packages:
   ```
   python -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   ```
4. Open the notebook in VS Code or Jupyter, choose the `.venv` environment and run all cells. The first run takes about 10 to 20 minutes.

**SQL:** run Step 1 of the `.sql` file in PostgreSQL, import the five CSV files that it names, then run the other steps.

The Kaggle files are not in this repository, because they are over GitHub's 100 MB limit.

## Choices we made

- **AutoETS, not Prophet or LightGBM.** The project brief names Prophet and LightGBM. We need 1,514 forecasts, and most of them are for single products with many zero-sales days. AutoETS is fast, learns the weekly pattern and gives the past errors that MinT needs. A model with prices, events and SNAP days is the next step.
- **A sample of 140 products.** We took 20 products from each of the 7 departments, so the notebook runs on a normal laptop.
- **Assumed costs.** M5 has no costs, delivery times or box sizes. Our values are in [data and API](docs/data-and-api.md#assumptions).

## Use of AI

The notebook and the SQL file are my own work. I used Claude, an AI assistant, to review them and to help with the portal, the export script, the documents and the demo video script. Full list: [Use of AI](../README.md#use-of-ai).

## Limits

- The sample has only 5% of all units, and Wisconsin has too little weight in it.
- AutoETS knows past sales, not the calendar. The biggest miss was 407 units, on Sunday 15 May 2016.
- The simulation uses 28 real days of demand. Christmas, SNAP timing and long-term growth are not in it.
- Zero sales can also mean an empty shelf, so real demand may be higher.
