# How the portal works, in simple words

Read this before a demo or an interview about the portal.

## The big picture

The portal has two parts.

- **The website (frontend)** is what you see: pages, buttons and charts. It is made with **React**.
- **The API (backend)** does the calculations. It is made with **FastAPI**, in Python.

Think of a restaurant. The website is the waiter who takes your order. The API is the kitchen. The waiter does not cook, and the kitchen does not talk to guests.

When you click a button:

1. The website sends a question to the API, for example "What happens in store CA_1 with 99% service?"
2. The API calculates the answer from small saved files.
3. The website shows the answer as text and charts.

## Why no database and no model training?

The slow work is already done in the notebooks: the forecasts and the training of the scorecard. The portal reads the finished results from small files (about 2.5 MB together). So it is fast, cheap and easy to put online.

Some things are still calculated live: stock rules, the simulation, purchase orders, credit decisions and loan policies.

## DemandPulse, page by page

| Page | What it does | Say this in a demo |
|---|---|---|
| Overview | Main results of the notebook | "The new rule cuts empty-shelf days from 2.96% to 0.67%, at about half the cost" |
| Demand forecast | Real sales against the forecast for 28 hidden days | "I can look at all stores, one store or one product, and the numbers always add up" |
| What-if scenarios | Changes demand, delivery time, order cost and service level, then plays 182 days, 100 times | "All plans get the same customers, so the comparison is fair" |
| Purchase orders | Shows what to order today, and downloads it as a CSV file | "A product is ordered when its stock, plus what is on the way, falls to the reorder point" |

**Be ready for this question: "Where does the stock come from?"** It is example stock. The Walmart data does not say how much stock the stores have. You can type real numbers or upload a stock file.

## CreditLens, page by page

| Page | What it does | Say this in a demo |
|---|---|---|
| Overview | Main results of the scorecard | "Past behaviour helps most for people with a thin credit file" |
| Check an applicant | Score, decision and reasons for one person | "Every decline has clear reasons" |
| Policy what-if | Changes the loan rules and counts the decisions for 92,254 past applicants | "A relaxed policy approves more people, but more of them default" |
| Fairness | Compares approval rates by age and gender | "Gender passes. Age does not, so this policy is not ready for real customers" |
| API security | Tests the access key: none, wrong and correct | "Without the right key, the API blocks the request" |

## How is a credit score calculated?

1. Each answer falls into a group, for example "under 2% of instalments late".
2. Each group has points. This one gives about 53. The points were learned from 215,257 past applicants.
3. The points are added up. More points mean a safer person.
4. The risk decides the band, from A (safest) to E.
5. The loan rules turn the band into Approve, Review or Decline.

## Questions people may ask

**Is the API really secure?** It needs an access key and checks every input. The online demo uses a public key, so everybody can try it. That shows how the lock works, but it does not keep visitors out. For real use, private keys are saved on the server.

**Does the portal show real customers?** No. It has only counts of groups, and made-up example applicants.

**How do you know the portal is correct?** Automatic tests compare it with the notebooks: stock rules, simulation costs, credit scores, policy decisions and fairness.

**Why Vercel?** It runs the website and the Python API together under one address, straight from GitHub.

**What would you improve next?** Add prices, events and SNAP days to the forecast. Improve the age fairness. Test the scorecard on a later time period.
