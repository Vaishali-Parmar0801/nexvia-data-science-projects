# CreditLens: architecture

## From raw data to the portal

```mermaid
flowchart TB
    subgraph Data["1. Data: 7 Home Credit files"]
        R1[application_train]
        R2[bureau and<br/>bureau_balance]
        R3[previous_application]
        R4[POS, credit card and<br/>instalment payments]
    end
    subgraph Notebook["2. Notebook (Python)"]
        N1[Clean, then one row<br/>per applicant]
        N2[Thin-file flag and<br/>warning signs]
        N3[Scorecard: OptBinning and<br/>logistic regression]
        N4[Loan policy]
        N5[Fairness: Fairlearn]
        N6[Reasons: SHAP]
    end
    subgraph Files["3. Small files for the API"]
        F1[scorecard.json<br/>groups, points, weights]
        F2[policy_grid.json<br/>applicants counted in groups]
        F3[credit_results.json<br/>main results]
    end
    subgraph Use["4. Use"]
        Q[(PostgreSQL<br/>10 questions)]
        A[Secured FastAPI<br/>backend/credit.py]
        W[React portal]
    end
    R1 & R2 & R3 & R4 --> N1 --> N2 --> N3 --> N4 --> N5
    N3 --> N6
    N3 -- export_scorecard.py --> F1
    N4 -- export_scorecard.py --> F2
    N5 -- export_scorecard.py --> F3
    R1 & R2 & R3 & R4 --> Q
    F1 & F2 & F3 --> A --> W
```

The scorecard is trained **once**, outside the portal. The API reads the finished table, so it starts quickly and needs only two Python packages (FastAPI and NumPy).

No applicant from the data is in the portal. `policy_grid.json` has 5,893 groups with counts, and no IDs.

## What happens when an underwriter checks an applicant

```mermaid
sequenceDiagram
    participant U as Underwriter
    participant W as Website
    participant A as API
    U->>W: Fills in the form
    W->>A: POST /api/credit/decision with the access key
    A->>A: Is the key correct?
    alt Key is missing or wrong
        A-->>W: Error 401: blocked
    else Key is correct
        A->>A: Are the numbers possible? If not, error 422
        A->>A: Score, risk band, loan rules, reasons
        A->>A: Write a log line without personal details
        A-->>W: Decision and reasons
        W-->>U: Approve, Review or Decline
    end
```

## How the policy decides

The strictest rule wins.

```mermaid
flowchart TB
    S[Risk from the scorecard] --> D{Band E, or over half of<br/>instalments late, or payment<br/>over 50% of income?}
    D -- Yes --> X[Decline]
    D -- No --> R{Band D, or payment over 35%<br/>of income, or thin file with<br/>2 or more warning signs?}
    R -- Yes --> Y[Review by a person]
    R -- No --> Z[Approve]
```

| Band | Risk of default | Example interest | Decision |
|---|---|---|---|
| A | Up to 3% | 12% | Approve |
| B | Up to 6% | 16% | Approve |
| C | Up to 10% | 21% | Approve |
| D | Up to 16% | 28% | Review |
| E | Over 16% | None | Decline |

**Warning signs** (thin-file applicants only, one point each): over 10% of instalments late, over 10% paid in parts, over 10% of past applications refused, over 70% of the card limit used.

## Security

| Protection | How |
|---|---|
| Access key | Every `/api/credit/...` address needs the header `X-API-Key`. Without the right key: error 401 |
| Private keys | Saved on the server in `API_KEYS`, never in the code |
| Safe comparison | The API needs the same time for every wrong key, so nobody can guess it letter by letter |
| Input check | Impossible values get error 422 |
| Log | Request number, decision and band. No applicant details |

The online demo uses the public key `nexvia-demo`, so reviewers can try it. It shows how the lock works, but it does not keep visitors out. For real use, the owner sets `API_KEYS`.
