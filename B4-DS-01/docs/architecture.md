# DemandPulse: architecture

## From raw data to the portal

```mermaid
flowchart TB
    subgraph Data["1. Data"]
        R1[sales_train_evaluation.csv]
        R2[calendar.csv]
        R3[sell_prices.csv]
    end
    subgraph Notebook["2. Notebook (Python)"]
        N1[Clean and reshape<br/>1,058,400 rows]
        N2[Build 6 levels<br/>1,514 series]
        N3[AutoETS forecasts]
        N4[MinT and Bottom-Up]
        N5[Safety stock, reorder point,<br/>order size, storage limit]
        N6[Simulation<br/>182 days x 100]
    end
    subgraph Results["3. Result files"]
        S1[forecast_results.csv]
        S2[inventory_policy.csv]
        S3[simulation_results.csv]
        S4[weekly_sales.csv]
    end
    subgraph Use["4. Use"]
        Q[(PostgreSQL<br/>19 questions)]
        A[FastAPI<br/>backend/demand.py]
        W[React website]
        O[Purchase orders CSV]
    end
    R1 & R2 & R3 --> N1 --> N2 --> N3 --> N4 --> N5 --> N6
    N1 --> S4
    N4 --> S1
    N5 --> S2
    N6 --> S3
    N1 --> Q
    S1 & S2 & S3 --> Q
    S1 & S2 & S3 & S4 --> A --> W --> O
```

The forecast runs **once, in the notebook**. The portal reads the saved results, so it opens quickly and does not need the forecast libraries. The stock rules and the simulation run **live** in the API, because the user can change the settings.

## The six levels

```mermaid
flowchart TB
    T["Total: 1 series"] --> S["State: 3"]
    S --> ST["Store: 10"]
    ST --> C["Store and category: 30"]
    C --> D["Store and department: 70"]
    D --> P["Product in a store: 1,400"]
```

Together 1,514 series. MinT looks at the forecasts of all levels, trusts a level more if it was more accurate in the past, and finds one set of numbers that adds up.

## What happens in a what-if scenario

```mermaid
sequenceDiagram
    participant U as Planner
    participant W as Website
    participant A as API
    U->>W: Demand +20%, delivery 2 days later, 99% service
    W->>A: POST /api/demand/scenario
    A->>A: Work out the stock rule again
    A->>A: Play 182 days, 100 times, for 3 plans
    A-->>W: Costs and empty-shelf days
    W-->>U: Charts and one clear sentence
```

All three plans (old rule, normal plan, your plan) get the same random customers and deliveries. So a difference comes from the plan and not from luck.

## Formulas

| What | Formula |
|---|---|
| Safety stock | z × √(delivery days × forecast error² + daily demand² × delivery change²), with z = 1.645 for 95% |
| Reorder point | daily demand × delivery days + safety stock |
| Order size (EOQ) | √(2 × yearly demand × cost of one order ÷ holding cost per unit), then cut to fit the store and rounded to full cases |
