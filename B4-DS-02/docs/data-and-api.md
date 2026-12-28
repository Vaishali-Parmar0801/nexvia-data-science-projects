# CreditLens: data and API

## Source data

Home Credit Default Risk, from [Kaggle](https://www.kaggle.com/competitions/home-credit-default-risk/data). The data belongs to its owners, and the Kaggle rules apply. We made no rows or columns up.

| File | One row is | Rows |
|---|---|---|
| `application_train.csv` | One applicant | 307,511 |
| `bureau.csv` | One loan with another lender | 1,716,428 |
| `bureau_balance.csv` | One month of one bureau loan | 27,299,925 |
| `previous_application.csv` | One earlier Home Credit application | 1,670,214 |
| `POS_CASH_balance.csv` | One month of one shop or cash loan | 10,001,358 |
| `credit_card_balance.csv` | One month of one credit card | 3,840,312 |
| `installments_payments.csv` | One payment | 13,605,401 |

**Target:** `TARGET = 1` means payment difficulties (default), and `TARGET = 0` means none recorded. 8.07% of applicants defaulted.

## Cleaning steps

| Step | Why |
|---|---|
| `DAYS_EMPLOYED = 365243` becomes empty (55,374 people) | It is a code for "not working now". Almost all of them are pensioners |
| Missing values are kept as their own group | Missing is information: people with no bureau enquiry data default more (10.3% against 7.7%) |
| Each history file becomes one row per applicant before joining | Joining the raw files would repeat applicants |
| "Paid partly" is called "paid in parts" | In 99.8% of these cases the full amount was paid in the end |

## Signals in the scorecard

The scorecard starts with 15 signals and drops the 4 weakest (Information Value under 0.02).

| Signal | Meaning | Information Value |
|---|---|---|
| `EXT_SOURCE_3` | External score 3 | 0.334 |
| `EXT_SOURCE_2` | External score 2 | 0.323 |
| `EXT_SOURCE_1` | External score 1 | 0.150 |
| `DAYS_EMPLOYED` | Time in the current job | 0.116 |
| `PREV_REFUSED_RATE` | Share of past applications refused | 0.071 |
| `INST_LATE_RATE` | Share of instalments paid late | 0.064 |
| `CARD_UTILISATION` | Share of the card limit used | 0.063 |
| `BUREAU_DEBT_MEAN` | Average debt per loan with other lenders | 0.054 |
| `INST_DAYS_LATE_MEAN` | Average days late | 0.052 |
| `INST_PARTLY_PAID_RATE` | Share of instalments paid in parts | 0.052 |
| `AMT_CREDIT` | Loan amount | 0.034 |

Dropped: ever late on a shop loan, number of bureau loans, income, and loan payment compared with income. The last one is still used in the policy rules.

## API

Every address needs the header `X-API-Key`. The demo key is `nexvia-demo`. Interactive documentation: `/api/docs` on the running portal.

| Address | What you send | What you get |
|---|---|---|
| `GET /api/credit/summary` | Nothing | The main results |
| `POST /api/credit/decision` | One applicant | Score, risk, band, decision and reasons |
| `POST /api/credit/policy` | The loan rules | What they decide for 92,254 applicants, and if it is fair |

**Applicant**

| Field | Allowed values | Needed? |
|---|---|---|
| `income`, `loan_amount`, `loan_payment` | Over 0 | Yes |
| `years_in_job` | 0 to 70 | No |
| `external_score_1`, `_2`, `_3` | 0 to 1 | No |
| `bureau_loans` | 0 or more. 0 or 1 means thin-file | No (0) |
| `bureau_debt` | Average debt per loan | No |
| `late_percent`, `parts_percent`, `refused_percent` | 0 to 100 | No |
| `days_late` | 0 or more | No |
| `card_use_percent` | 0 to 1000 | No |

An empty value means "no record". It is never treated as low or high. The API does not ask for age or gender.

**Example**

```
curl -X POST http://localhost:8000/api/credit/decision -H "Content-Type: application/json" -H "X-API-Key: nexvia-demo" -d "{\"income\": 180000, \"loan_amount\": 450000, \"loan_payment\": 22000, \"years_in_job\": 9, \"external_score_2\": 0.66, \"external_score_3\": 0.58, \"bureau_loans\": 1}"
```

Answer (shortened):

```json
{
  "decision": "Approve",
  "risk_percent": 2.66,
  "score": 591,
  "band": "A",
  "interest": "12%",
  "file_type": "Thin-file",
  "warning_signs": 0,
  "rules": [],
  "reasons": []
}
```

For Review and Decline, `rules` says which loan rules apply, and `reasons` has up to four reasons to tell the applicant.

**Errors**

| Code | Meaning |
|---|---|
| 401 | The access key is missing or wrong |
| 422 | A value is not possible, for example an income below 0 |
