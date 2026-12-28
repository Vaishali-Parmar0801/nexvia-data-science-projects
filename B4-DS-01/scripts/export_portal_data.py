"""Prepare the DemandPulse files for the portal.

It copies the three result files of the notebook and adds up the clean daily sales
to units per week, so the portal can show two years of history in a small file.

Run:  python export_portal_data.py "<Project 1 folder>" "<portal data folder>"
"""
import shutil
import sys
from pathlib import Path

import pandas as pd

PROJECT, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

for name in ["forecast_results.csv", "inventory_policy.csv", "simulation_results.csv"]:
    shutil.copy(PROJECT / "sql_data" / name, OUT / name)

daily = pd.read_csv(PROJECT / "Proceed_Data" / "M5_clean_daily.csv",
                    usecols=["date", "store_id", "cat_id", "sales", "is_test"], parse_dates=["date"])
train = daily[~daily["is_test"]]
# The training days are 28 April 2014 to 24 April 2016: full weeks, Monday to Sunday
train = train.assign(week=train["date"] - pd.to_timedelta(train["date"].dt.weekday, unit="D"))
weekly = train.groupby(["store_id", "cat_id", "week"])["sales"].sum().reset_index(name="units")
weekly["units"] = weekly["units"].round(1)
weekly.to_csv(OUT / "weekly_sales.csv", index=False)
days = train.groupby("week")["date"].nunique()
print("weekly rows:", len(weekly), "| units:", weekly["units"].sum(), "| days per week:", days.min(), "to", days.max())
