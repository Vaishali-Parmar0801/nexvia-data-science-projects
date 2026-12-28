# CreditLens: test results

We hid 30% of the applicants (92,254 people) from the scorecard. The scorecard and policy results below come from these people.

## 1. How strong is the scorecard?

**Gini** shows how well the scorecard separates people who repay from people who default. 0% is guessing and 100% is perfect.

| | Basic data only | With past behaviour | Gain |
|---|---|---|---|
| All applicants | 45.5% | **47.8%** | 2.3 points |
| Thin-file applicants | 40.1% | **44.5%** | 4.3 points (before rounding) |

Past behaviour helps thin-file applicants almost twice as much.

## 2. Is the predicted risk honest?

Applicants in 10 equal groups, from the safest (1) to the riskiest (10):

| Group | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Predicted default rate (%) | 1.4 | 2.3 | 3.2 | 4.1 | 5.1 | 6.4 | 8.1 | 10.4 | 14.2 | 25.2 |
| Real default rate (%) | 1.4 | 2.7 | 3.2 | 4.0 | 4.7 | 6.1 | 7.9 | 11.0 | 14.9 | 24.8 |

![Scorecard test](../charts_professional/27_scorecard_test.png)

## 3. What does the policy decide?

| Decision | Applicants | Share | Default rate |
|---|---|---|---|
| Approve | 61,281 | 66.4% | **4.4%** |
| Review | 19,097 | 20.7% | 11.1% |
| Decline | 11,876 | 12.9% | 22.0% |

| Band | Applicants | Share | Default rate |
|---|---|---|---|
| A | 21,176 | 23.0% | 2.2% |
| B | 26,775 | 29.0% | 4.2% |
| C | 19,988 | 21.7% | 7.6% |
| D | 13,610 | 14.8% | 13.4% |
| E | 10,705 | 11.6% | 23.5% |

78% of the declined people did repay. A decline is a risk decision, not proof that a person is a bad payer.

**Stricter or more relaxed?**

| Policy | Approved | Review | Declined | Default rate of approved people |
|---|---|---|---|---|
| Strict: band C goes to review | 47.4% | 39.7% | 12.9% | 3.3% |
| **Our policy** | 66.4% | 20.7% | 12.9% | 4.4% |
| Relaxed: band D is approved | 78.8% | 8.3% | 12.9% | 5.8% |

## 4. Is it fair?

- **Parity ratio:** the lowest approval rate divided by the highest. A common limit is 0.80.
- **Equalized odds gap:** the difference between groups for people with the same real result. Closer to 0 is better.

| Group | Parity ratio | Equalized odds gap | Result |
|---|---|---|---|
| Gender | 0.92 | 0.05 | Pass |
| Age | **0.57** | 0.36 | **Does not pass** |

| Age | Approved | Approved, only people who repaid |
|---|---|---|
| Under 30 | 44.0% | 46.9% |
| 30-39 | 62.7% | 66.1% |
| 40-49 | 71.6% | 74.0% |
| 50-59 | 74.3% | 76.1% |
| 60+ | 77.4% | 78.4% |

**Can we repair it?** We built the scorecard again without the two signals most linked to age:

| Scorecard | Gini | Age ratio |
|---|---|---|
| Ours | 47.8% | 0.57 |
| Without time in the job | 46.9% | 0.67 |
| Without external score 1 | 46.3% | 0.61 |
| Without both | 45.1% | **0.75** |

This is better, but still under 0.80. So the policy is not ready for real customers.

## 5. Does the warning-sign rule work?

Thin-file applicants only, 80,092 people. This rule was chosen and checked on the same data, so real results may be weaker.

| Warning signs | Applicants | Default rate |
|---|---|---|
| 0 | 38,168 | 7.0% |
| 1 | 17,899 | 10.3% |
| 2 | 13,411 | 13.0% |
| 3-4 | 5,855 | **17.0%** |
| No history | 4,759 | 6.1% |

Reviewing everyone with 2 or more signs means checking 24% of thin-file applicants. This finds 36% of the defaulters. But 86% of the reviewed people repaid, so the rule leads to a review and not to a decline.

## 6. SQL check

On 28 December 2026 we ran the full SQL file on an empty PostgreSQL 18 database, with the seven original files.

- All 58.4 million rows were imported, with the right columns.
- All 23 statements after the import ran without an error.
- The answers match the notebook. Examples: 80,092 thin-file applicants, default rates of 9.43% and 7.59%, and every row of the warning-sign table above.

## 7. API and portal tests

27 automatic tests check the CreditLens part of the portal and the API, and all pass.

| What we test | How |
|---|---|
| Same scores as the original scorecard | 200 made-up people with known answers. When we made the scorecard table, we also compared all 92,254 hidden applicants: the scores were the same |
| Same policy and fairness | The numbers of sections 3 and 4 |
| Access key | No key, a wrong key and an empty key give error 401. The key is checked before the numbers |
| Private keys | When they are set, the demo key stops working |
| Input check | Impossible values give error 422 |
| Honest reasons | A missing value is never called low or high |

Some of these tests also check the open DemandPulse addresses.

```
cd portal/backend
.venv\Scripts\python -m pytest tests/test_credit.py tests/test_api.py
```
