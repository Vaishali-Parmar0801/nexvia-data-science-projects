# Nexvia data science portal

**Live:** https://nexvia-data-science-projects-portal.vercel.app

One website for two projects:

- **DemandPulse (B4-DS-01):** demand forecast, what-if scenarios and purchase orders for 10 Walmart stores
- **CreditLens (B4-DS-02):** credit scorecard, loan policy, fairness check and reasons for every decision

## Start it on your laptop

You need Python 3.12 or newer and Node.js 22 or newer.

**Windows:** double-click `start-portal.bat` in the main folder.

**By hand**, in two terminals:

```
cd portal/backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m uvicorn main:app --port 8000
```

```
cd portal/frontend
npm install
npm run dev
```

Then open http://localhost:5173. The API documentation is at http://localhost:8000/api/docs.

## How it works

```
Browser  ->  React website (frontend)  ->  FastAPI (backend)  ->  small data files (backend/data)
```

| File | What it does |
|---|---|
| `frontend/src/pages/` | One file for each page |
| `frontend/src/charts.jsx` | The charts |
| `frontend/src/api.js` | Sends questions to the API |
| `backend/main.py` | The API: addresses, input checks and the access key |
| `backend/demand.py` | Forecast, stock rules, simulation and purchase orders |
| `backend/credit.py` | Scorecard, policy, fairness and reasons |
| `vercel.json` | Tells Vercel to run both parts under one address |

The data files come from the notebooks:

- `B4-DS-01/scripts/export_portal_data.py` copies the DemandPulse results and adds up sales per week.
- `B4-DS-02/scripts/export_scorecard.py` builds the scorecard again, with the same steps as the notebook, and saves it as a small table. So the API does not need the large machine learning libraries.

## The API

| Address | Key needed | What it gives |
|---|---|---|
| `GET /api/health` | No | Is the API running? |
| `GET /api/demand/summary` | No | Main results |
| `GET /api/demand/options` | No | Stores, categories and products |
| `GET /api/demand/forecast` | No | Real sales and forecast for a store, state, category or product |
| `POST /api/demand/scenario` | No | Simulation of a what-if scenario |
| `GET /api/demand/example-stock` | No | Example stock for one store |
| `POST /api/demand/orders` | No | Purchase orders |
| `GET /api/credit/summary` | Yes | Main results |
| `POST /api/credit/decision` | Yes | Score, decision and reasons for one applicant |
| `POST /api/credit/policy` | Yes | What a policy decides, and if it is fair |

**Security:** the CreditLens API needs an access key in the header `X-API-Key`. Without the right key it answers with error 401.

- **Demo mode (default):** the key is `nexvia-demo`. It is public, and the portal sends it by itself, so reviewers can try everything. This shows how the lock works, but it does not keep visitors out.
- **Private mode:** set the environment variable `API_KEYS` on the server (separate more keys with commas). The demo key then stops working and the portal asks for a key.
- **Input check:** impossible values get error 422.
- **Log:** each decision writes one line with the request number, decision and risk band, and no details about the applicant.

The page **CreditLens > API security** tests the lock live: no key, a wrong key and the correct key.

## Tests

```
cd portal/backend
.venv\Scripts\python -m pytest
```

The tests check that the portal gives the same numbers as the notebooks: stock rules, simulation costs, credit scores, policy decisions and fairness ratios. They also check the access key and wrong input.

## Put it online with Vercel

1. Push this repository to GitHub.
2. Sign in at vercel.com with your GitHub account, then import the repository.
3. Set **Root Directory** to `portal`.
4. Click **Deploy**.

## Use of AI

I built this portal with the help of Claude, an AI assistant: the website, the API, the tests and the documents. It shows the results of my own analysis in the two notebooks. Full list: [Use of AI](../README.md#use-of-ai).

## Limits

- The forecast covers 25 April to 22 May 2016. It is not a live forecast.
- The data does not say how much stock the stores have, so purchase orders start with example stock.
- Order costs, delivery times, loan limits and interest rates are example values.
- The credit policy does not pass the fairness check for age (ratio 0.57, it should be at least 0.80). Do not use it for real decisions.
- The utility and mobile data named in the project brief is not in the Home Credit data. The alternative data here is past payment behaviour.
