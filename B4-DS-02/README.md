# CreditLens (B4-DS-02)

**Can past repayment behaviour help us judge applicants the credit bureau knows little about?**

Some people have almost no credit bureau record. We call them **thin-file** applicants: they have 0 or 1 bureau loan. A bank may decline them only because it knows too little. But 94% of them have a payment history with Home Credit itself. This project uses that history to build a scorecard, loan rules, a fairness check and clear reasons for every decision.

## Main results

**Yes, past behaviour helps, as a support for the external credit score.**

| | Result |
|---|---|
| Scorecard strength (Gini), thin-file applicants | 40.1% → **44.5%** with past behaviour |
| Scorecard strength (Gini), all applicants | 45.5% → **47.8%** |
| Default rate of thin-file applicants | 7.0% with no warning signs, **17.0%** with 3-4 |
| Policy | Approves 66%, reviews 21%, declines 13% |
| Default rate after the decision | **4.4%** of approved people, 22.0% of declined people |
| Fairness, gender | 0.92: pass |
| Fairness, age | **0.57: does not pass** (it should be at least 0.80) |

The scorecard results come from 92,254 applicants that it had never seen.

> **Do not use this policy on real customers.** It approves only 44% of people under 30, against 77% of people aged 60+. Age is not in the scorecard, but time in the job and external score 1 are linked to it. Without these two signals the ratio rises to 0.75, which is still too low.

![Default rate by number of warning signs](charts_professional/21_warning_signs.png)

## How it works

```mermaid
flowchart LR
    A[7 Home Credit files<br/>58.4 million rows] --> B[One row<br/>per applicant]
    B --> C[Explore and<br/>test ideas]
    B --> D[Scorecard<br/>OptBinning]
    D --> E[Loan policy]
    E --> F[Fairness check<br/>Fairlearn]
    D --> G[Reasons<br/>SHAP]
    E --> H[Secured API<br/>and portal]
    F --> H
    G --> H
```

1. **Prepare.** Seven files become one row for each of 307,511 applicants.
2. **Scorecard.** Each signal is cut into groups, and each group gets points (Weight of Evidence). A logistic regression decides how much each signal counts. Age, gender and family status are not used.
3. **Policy.** The risk, the loan payment and the warning signs lead to Approve, Review or Decline.
4. **Fairness.** We compare the approval rates by gender and age.
5. **Reasons.** SHAP finds what pushed the risk up, and we write it in simple words.

More detail: [architecture](docs/architecture.md), [data and API](docs/data-and-api.md), [test results](docs/test-results.md).

## What is in this folder

| File or folder | What it is |
|---|---|
| `Credit_Decisioning.ipynb` | The full analysis, with results |
| `Credit_Decisioning.sql` | Checks the data and answers 10 business questions in PostgreSQL |
| `Credit_Decisioning_Presentation.pdf` | The slides |
| `charts_professional/` | 31 charts from the notebook |
| `scripts/export_scorecard.py` | Builds the scorecard again and saves it as a small table for the API |
| `docs/` | Architecture, data and API, test results |

The underwriter portal is in [`../portal`](../portal/README.md). It checks one applicant, tries other loan rules, shows the fairness check and tests the API security.

## Run it yourself

You need Python 3.13. Use a separate environment for each project.

1. Download the data from [Kaggle: Home Credit Default Risk](https://www.kaggle.com/competitions/home-credit-default-risk/data). You need a free account and must accept the rules. The files need about 2.7 GB.
2. In this folder, make a new folder `Raw_Data` and put the CSV files in it.
3. Install the packages:
   ```
   python -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   ```
4. Open the notebook in VS Code or Jupyter, choose the `.venv` environment and run all cells.

**SQL:** run Step 1 of the `.sql` file in PostgreSQL, import the seven CSV files, then run the other steps.

The Kaggle files are not in this repository, because they are over GitHub's 100 MB limit.

## Choices we made

- **Which "alternative data"?** The project brief names utility and mobile data. The Home Credit files do not have them, and we did not make them up. Our alternative data is past behaviour: instalments, earlier applications, shop loans and credit cards.
- **A simple scorecard, not a complex model.** A bank must explain every decision. With points, anyone can see where a score comes from.
- **A small table in the API.** The API reads the finished scorecard from a small file, so it does not need the machine learning libraries. It gives the same scores as the original (see [test results](docs/test-results.md)).

## Use of AI

The notebook and the SQL file are my own work. I used Claude, an AI assistant, to review them and to help with the portal, the export script, the documents and the demo video script. Full list: [Use of AI](../README.md#use-of-ai).

## Limits

- The results show links, not causes. Late payment does not prove that a person will default again.
- The scorecard is tested on hidden applicants, but not on a later time period.
- The warning-sign rule was chosen and checked on the same data, so real results may be weaker.
- The loan limits and interest rates are example values. A real bank must set its own.
- The data probably has only people who received a loan. Rejected people may behave differently.
