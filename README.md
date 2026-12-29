# Nexvia data science projects

Two data science projects in one repository, with one portal to try them both.

| Project | Question | Main result |
|---|---|---|
| [**DemandPulse** (B4-DS-01)](B4-DS-01/README.md) | How much should each store order, and when? | Days with an empty shelf fall from 2.96% to **0.67%**, at about half the cost |
| [**CreditLens** (B4-DS-02)](B4-DS-02/README.md) | Can past payments show who will repay a loan? | Past behaviour makes the scorecard stronger for people with a thin credit file: Gini 40.1% → **44.5%** |

**Live portal:** https://nexvia-data-science-projects-portal.vercel.app

The results are honest about their limits. The costs in DemandPulse are assumptions. The loan policy in CreditLens does not pass the fairness check for age, so it must not be used on real customers.

## How it fits together

```mermaid
flowchart LR
    M[Walmart M5 data] --> D[DemandPulse notebook]
    H[Home Credit data] --> C[CreditLens notebook]
    D --> F[Small result files]
    C --> F
    F --> A[FastAPI]
    A -- open --> P[React portal]
    A -- access key --> P
    P --> V[Vercel]
```

## Where to find things

| For each project | DemandPulse | CreditLens |
|---|---|---|
| Overview and set-up | [README](B4-DS-01/README.md) | [README](B4-DS-02/README.md) |
| Analysis | [Notebook](B4-DS-01/Hierarchical_Forecasting_Optimization.ipynb) | [Notebook](B4-DS-02/Credit_Decisioning.ipynb) |
| SQL | [SQL file](B4-DS-01/Hierarchical_Forecasting_Optimization.sql) | [SQL file](B4-DS-02/Credit_Decisioning.sql) |
| Architecture | [Diagram](B4-DS-01/docs/architecture.md) | [Diagram](B4-DS-02/docs/architecture.md) |
| Data and API | [Document](B4-DS-01/docs/data-and-api.md) | [Document](B4-DS-02/docs/data-and-api.md) |
| Test results | [Document](B4-DS-01/docs/test-results.md) | [Document](B4-DS-02/docs/test-results.md) |
| Slides | [PDF](B4-DS-01/Hierarchical_Forecasting_Presentation.pdf) | [PDF](B4-DS-02/Credit_Decisioning_Presentation.pdf) |

The portal has its own [README](portal/README.md) and a [guide in simple words](portal/HOW_IT_WORKS.md).

## Start the portal on your laptop

You need Python 3.12 or newer and Node.js 22 or newer. You do **not** need the Kaggle data.

- **Windows:** double-click `start-portal.bat`.
- **Other systems:** follow the steps in the [portal README](portal/README.md).

## Tools

Python, pandas, StatsForecast, HierarchicalForecast, scikit-learn, OptBinning, Fairlearn, SHAP, PostgreSQL, FastAPI, React and Vercel.

## Use of AI

I used **Claude**, an AI assistant from Anthropic, as a supporting tool.

| Part | Who did it |
|---|---|
| Data analysis: both Python notebooks and both SQL files | My own work. Claude reviewed them and suggested small corrections |
| Slides | My own work. Claude reviewed them and suggested small changes to the text |
| Portal: website, API, automatic tests and the two export scripts in `scripts/` | Built with Claude, from the results of my analysis |
| Documents: README files, architecture, data and API, test results, portal guide | Written with Claude |
| Demo video scripts | Drafted with Claude |

## Data

The data is public, from two Kaggle competitions: [M5 Forecasting - Accuracy](https://www.kaggle.com/competitions/m5-forecasting-accuracy/data) and [Home Credit Default Risk](https://www.kaggle.com/competitions/home-credit-default-risk/data). The original files are not in this repository, because they are too big for GitHub and belong to their owners.
