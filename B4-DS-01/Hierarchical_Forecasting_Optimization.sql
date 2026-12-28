-- =====================================================================
-- HIERARCHICAL FORECASTING AND INVENTORY PROJECT (PostgreSQL)
--
-- This file follows the same order as the notebook:
--   STEP 1: create the tables and import the CSV files
--   STEP 2: check the data
--   STEP 3: build smaller tables for the analysis
--   STEP 4: answer the business questions
--
-- Python did the cleaning, forecasting and simulation. SQL checks the data
-- and answers the business questions with the same numbers.
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS m5;

-- =====================================================================
-- STEP 1: CREATE 5 EMPTY TABLES (one table for each CSV file)
-- INTEGER = whole number | NUMERIC = number with decimals | TEXT = words
-- DATE = a day           | BOOLEAN = true or false
--
-- Why not the raw sales file? It has 1,947 columns, and a PostgreSQL table
-- can have only 1,600. So we use the clean file from the notebook,
-- where every day is a row and not a column.
-- =====================================================================
-- 1. calendar: one row = one day
--    File: Raw_Data/calendar.csv
DROP TABLE IF EXISTS m5.calendar;
CREATE TABLE m5.calendar (
    date DATE,
    wm_yr_wk INTEGER,
    weekday TEXT,
    wday INTEGER,
    month INTEGER,
    year INTEGER,
    d TEXT,
    event_name_1 TEXT,
    event_type_1 TEXT,
    event_name_2 TEXT,
    event_type_2 TEXT,
    snap_ca INTEGER,
    snap_tx INTEGER,
    snap_wi INTEGER
);

-- 2. daily_sales: one row = one product in one store on one day (the main table)
--    File: Proceed_Data/M5_clean_daily.csv
DROP TABLE IF EXISTS m5.daily_sales;
CREATE TABLE m5.daily_sales (
    id TEXT,
    item_id TEXT,
    dept_id TEXT,
    cat_id TEXT,
    store_id TEXT,
    state_id TEXT,
    sales NUMERIC,
    date DATE,
    wm_yr_wk INTEGER,
    weekday TEXT,
    wday INTEGER,
    month INTEGER,
    year INTEGER,
    event_name_1 TEXT,
    event_type_1 TEXT,
    is_event INTEGER,
    snap INTEGER,
    sell_price NUMERIC,
    revenue NUMERIC,
    is_test BOOLEAN
);

-- 3. forecast_results: one row = one product in one store on one test day
--    File: sql_data/forecast_results.csv
DROP TABLE IF EXISTS m5.forecast_results;
CREATE TABLE m5.forecast_results (
    store_id TEXT,
    item_id TEXT,
    date DATE,
    actual_sales INTEGER,
    repeat_last_week NUMERIC,
    mint_forecast NUMERIC
);

-- 4. inventory_policy: one row = the stock rule of one product in one store
--    File: sql_data/inventory_policy.csv
DROP TABLE IF EXISTS m5.inventory_policy;
CREATE TABLE m5.inventory_policy (
    store_id TEXT,
    item_id TEXT,
    cat_id TEXT,
    daily_forecast NUMERIC,
    forecast_error NUMERIC,
    price NUMERIC,
    delivery_days INTEGER,
    delivery_days_change NUMERIC,
    space_per_unit NUMERIC,
    case_size INTEGER,
    safety_stock_95 NUMERIC,
    reorder_point_95 NUMERIC,
    safety_stock_99 NUMERIC,
    reorder_point_99 NUMERIC,
    eoq NUMERIC,
    order_qty_95 INTEGER,
    order_qty_99 INTEGER,
    avg_sales_28_days NUMERIC
);

-- 5. simulation_results: one row = one stock policy
--    File: sql_data/simulation_results.csv
CREATE TABLE m5.simulation_results (
    policy TEXT,
    fill_rate_percent NUMERIC,
    stockout_days_percent NUMERIC,
    lost_units_yr NUMERIC,
    holding_cost_yr NUMERIC,
    ordering_cost_yr NUMERIC,
    lost_profit_yr NUMERIC
);

-- NOW STOP AND IMPORT THE 5 CSV FILES, ONE TIME ONLY.
-- In pgAdmin: right-click the table > Import/Export Data > Import > choose the file
--             Options: Header = ON, Delimiter = comma

-- =====================================================================
-- STEP 2: CHECK THE DATA (notebook parts 1 and 3)
-- Run one query at a time in pgAdmin: select it, then press F5.
-- =====================================================================

-- 2.1 Did every row arrive? If a number is double, the file was imported twice.
SELECT (SELECT COUNT(*) FROM m5.calendar)           AS calendar_rows,
       (SELECT COUNT(*) FROM m5.daily_sales)        AS daily_sales_rows,
       (SELECT COUNT(*) FROM m5.forecast_results)   AS forecast_rows,
       (SELECT COUNT(*) FROM m5.inventory_policy)   AS policy_rows,
       (SELECT COUNT(*) FROM m5.simulation_results) AS simulation_rows;

-- 2.2 Look at a few rows
SELECT date, store_id, item_id, sales, sell_price, revenue, snap, is_test
FROM m5.daily_sales
LIMIT 5;

-- 2.3 How many products, stores and days do we have?
SELECT COUNT(DISTINCT item_id)  AS products,
       COUNT(DISTINCT store_id) AS stores,
       COUNT(DISTINCT date)     AS days,
       MIN(date)                AS first_day,
       MAX(date)                AS last_day
FROM m5.daily_sales;

-- 2.4 Is any product-store-day repeated? (no rows in the result = no duplicates)
SELECT id, date, COUNT(*) AS times_found
FROM m5.daily_sales
GROUP BY id, date
HAVING COUNT(*) > 1;

-- 2.5 Missing or impossible values (all three must be 0)
--     COUNT(*) counts all rows, COUNT(column) skips empty ones
SELECT COUNT(*) - COUNT(sell_price)          AS missing_prices,
       COUNT(*) - COUNT(sales)               AS missing_sales,
       COUNT(*) FILTER (WHERE sales < 0)     AS negative_sales
FROM m5.daily_sales;

-- 2.6 Blank events in the calendar mean "no event that day"
SELECT COUNT(*)                                             AS days,
       COUNT(event_name_1)                                  AS days_with_event,
       ROUND(100.0 * (COUNT(*) - COUNT(event_name_1)) / COUNT(*), 1) AS blank_percent
FROM m5.calendar;

-- 2.7 Is Christmas repaired? (stores were closed, so raw sales were almost zero)
SELECT date, SUM(sales) AS units_after_fix
FROM m5.daily_sales
WHERE month = 12 AND EXTRACT(DAY FROM date) = 25
GROUP BY date
ORDER BY date;

-- 2.8 Training and test period
SELECT CASE WHEN is_test THEN 'Test' ELSE 'Training' END AS period,
       MIN(date)  AS first_day,
       MAX(date)  AS last_day,
       SUM(sales) AS units
FROM m5.daily_sales
GROUP BY is_test
ORDER BY first_day;

-- =====================================================================
-- STEP 3: BUILD SMALLER TABLES FOR THE ANALYSIS (notebook part 5)
--
-- Idea: the main table has more than 1 million rows. Most questions need only
-- daily totals, so we add up the sales once and use the small tables.
-- =====================================================================

-- 3.1 Only the training days, so the test days stay hidden
CREATE TABLE m5.train AS
SELECT id, item_id, dept_id, cat_id, store_id, state_id, date, wm_yr_wk,
       weekday, is_event, snap, sales, sell_price, revenue
FROM m5.daily_sales
WHERE is_test = FALSE;

-- 3.2 A primary key means: this combination is never empty and never repeated.
--     If there were duplicates, this line would give an error.
ALTER TABLE m5.train ADD PRIMARY KEY (id, date);

-- 3.3 One row per day, state and category
DROP TABLE IF EXISTS m5.daily_state_category;
CREATE TABLE m5.daily_state_category AS
SELECT date, weekday, state_id, cat_id, snap, is_event,
       SUM(sales)   AS units,
       SUM(revenue) AS revenue
FROM m5.train
GROUP BY date, weekday, state_id, cat_id, snap, is_event;

-- 3.4 Check: both numbers must be 1,401,909
SELECT (SELECT SUM(sales) FROM m5.train)                AS units_in_train,
       (SELECT SUM(units) FROM m5.daily_state_category) AS units_in_small_table;

-- =====================================================================
-- STEP 4: ANSWER THE BUSINESS QUESTIONS (notebook parts 5, 6, 9, 10 and 11)
-- Run one query at a time in pgAdmin: select it, then press F5.
-- =====================================================================

-- Q1. Which state sells the most, in total and per store?
--     California has 4 stores, so the total alone is not a fair comparison.
SELECT state_id,
       COUNT(DISTINCT store_id)                          AS stores,
       SUM(sales)                                        AS units,
       ROUND(SUM(sales) / COUNT(DISTINCT store_id))      AS units_per_store
FROM m5.train
GROUP BY state_id
ORDER BY units DESC;

-- Q2. Which stores are the best and the weakest?
--     RANK() gives place 1 to the store with the most units.
SELECT RANK() OVER (ORDER BY SUM(sales) DESC) AS place,
       store_id,
       SUM(sales)          AS units,
       ROUND(SUM(revenue)) AS revenue
FROM m5.train
GROUP BY store_id
ORDER BY place;

-- Q3. Which state grows fastest?
--     We compare the last 13 full weeks with the same 13 weeks one year before.
WITH growth AS (
    SELECT state_id,
           SUM(units) FILTER (WHERE date BETWEEN '2016-01-23' AND '2016-04-22') AS last_13_weeks,
           SUM(units) FILTER (WHERE date BETWEEN '2015-01-24' AND '2015-04-24') AS one_year_before
    FROM m5.daily_state_category
    GROUP BY state_id
)
SELECT state_id, one_year_before, last_13_weeks,
       ROUND(100 * (last_13_weeks / one_year_before - 1), 1) AS growth_percent
FROM growth
ORDER BY growth_percent DESC;

-- Q4. Which category brings the most revenue, in total and per product?
SELECT cat_id,
       COUNT(DISTINCT item_id)                                       AS products,
       ROUND(SUM(revenue))                                           AS total_revenue,
       ROUND(100 * SUM(revenue) / SUM(SUM(revenue)) OVER (), 1)      AS revenue_percent,
       ROUND(SUM(revenue) / COUNT(DISTINCT item_id))                 AS revenue_per_product
FROM m5.train
GROUP BY cat_id
ORDER BY total_revenue DESC;

-- Q5. How much revenue comes from the best 20% of products?
--     NTILE(5) sorts the products and cuts them into 5 equal groups.
WITH products AS (
    SELECT item_id, SUM(revenue) AS revenue
    FROM m5.train
    GROUP BY item_id
), product_groups AS (
    SELECT *, NTILE(5) OVER (ORDER BY revenue DESC) AS product_group
    FROM products
)
SELECT product_group,                               -- 1 = best 20%, 5 = weakest 20%
       COUNT(*)                                                  AS products,
       ROUND(100 * SUM(revenue) / SUM(SUM(revenue)) OVER (), 1)  AS revenue_percent
FROM product_groups
GROUP BY product_group
ORDER BY product_group;

-- Q6. Which weekday sells the most?
SELECT weekday,
       ROUND(SUM(units) / COUNT(DISTINCT date)) AS units_per_day
FROM m5.daily_state_category
GROUP BY weekday
ORDER BY units_per_day DESC;

-- Q7. Hypothesis H1: do SNAP days sell more?
--     First we add up each day, then we compare the average day.
WITH state_days AS (
    SELECT date, state_id, snap, SUM(units) AS units
    FROM m5.daily_state_category
    GROUP BY date, state_id, snap
)
SELECT state_id,
       ROUND(AVG(units) FILTER (WHERE snap = 0)) AS normal_day,
       ROUND(AVG(units) FILTER (WHERE snap = 1)) AS snap_day,
       ROUND(100 * (AVG(units) FILTER (WHERE snap = 1)
                  / AVG(units) FILTER (WHERE snap = 0) - 1), 1) AS extra_percent
FROM state_days
GROUP BY state_id
ORDER BY extra_percent DESC;

-- Q8. Which category gets the extra SNAP sales?
SELECT state_id, cat_id,
       ROUND(100 * (AVG(units) FILTER (WHERE snap = 1)
                  / AVG(units) FILTER (WHERE snap = 0) - 1), 1) AS extra_percent
FROM m5.daily_state_category
GROUP BY state_id, cat_id
ORDER BY extra_percent DESC;

-- Q9. Hypotheses H2 and H3: do weekends and event days sell more?
--     The averages are here. The p-values (is it luck?) are in the notebook.
WITH days AS (
    SELECT date, weekday, is_event, SUM(units) AS units
    FROM m5.daily_state_category
    GROUP BY date, weekday, is_event
)
SELECT 'Weekend compared with weekday' AS comparison,
       ROUND(AVG(units) FILTER (WHERE weekday IN ('Saturday', 'Sunday')))     AS special_day,
       ROUND(AVG(units) FILTER (WHERE weekday NOT IN ('Saturday', 'Sunday'))) AS normal_day,
       ROUND(100 * (AVG(units) FILTER (WHERE weekday IN ('Saturday', 'Sunday'))
                  / AVG(units) FILTER (WHERE weekday NOT IN ('Saturday', 'Sunday')) - 1), 1) AS difference_percent
FROM days
UNION ALL
SELECT 'Event day compared with normal day',
       ROUND(AVG(units) FILTER (WHERE is_event = 1)),
       ROUND(AVG(units) FILTER (WHERE is_event = 0)),
       ROUND(100 * (AVG(units) FILTER (WHERE is_event = 1)
                  / AVG(units) FILTER (WHERE is_event = 0) - 1), 1)
FROM days;

-- Q10. Hypothesis H4: do products sell more in cheaper weeks?
--      Usual price = the middle (median) weekly price of the product in that store.
--      A cheaper week = more than 2% below the usual price.
WITH weeks AS (
    SELECT id, wm_yr_wk, SUM(sales) AS units, AVG(sell_price) AS price
    FROM m5.train
    GROUP BY id, wm_yr_wk
), usual AS (
    SELECT id, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price) AS usual_price
    FROM weeks
    GROUP BY id
), compared AS (
    SELECT w.id,
           AVG(w.units) FILTER (WHERE w.price <  u.usual_price * 0.98) AS cheaper_weeks,
           AVG(w.units) FILTER (WHERE w.price >= u.usual_price * 0.98) AS normal_weeks
    FROM weeks w
    JOIN usual u ON u.id = w.id
    GROUP BY w.id
)
SELECT COUNT(*)                      AS product_stores,
       ROUND(AVG(cheaper_weeks), 2)  AS units_cheaper_week,
       ROUND(AVG(normal_weeks), 2)   AS units_normal_week,
       ROUND(100.0 * COUNT(*) FILTER (WHERE cheaper_weeks > normal_weeks) / COUNT(*)) AS sold_more_percent
FROM compared
WHERE cheaper_weeks IS NOT NULL
  AND normal_weeks IS NOT NULL;

-- Q11. On how many days does a typical product sell nothing?
WITH zero_days AS (
    SELECT id, cat_id,
           100 * AVG(CASE WHEN sales = 0 THEN 1 ELSE 0 END) AS zero_percent
    FROM m5.train
    GROUP BY id, cat_id
)
SELECT COALESCE(cat_id, 'ALL PRODUCTS') AS category,
       COUNT(*)                         AS product_stores,
       ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY zero_percent)::NUMERIC) AS typical_zero_days_percent
FROM zero_days
GROUP BY ROLLUP (cat_id)                -- ROLLUP adds one extra line for the total
ORDER BY typical_zero_days_percent;

-- Q12. How good is the forecast on each level?
--      MinT forecasts always add up. So we add the products together to get
--      stores, states and the total, and then we measure the error.
--      RMSE = typical size of a mistake (big mistakes count more). Lower is better.
WITH all_levels AS (
    SELECT '1) Total' AS level, 'Total' AS series, date,
           SUM(actual_sales) AS actual, SUM(repeat_last_week) AS old_way, SUM(mint_forecast) AS mint
    FROM m5.forecast_results
    GROUP BY date
    UNION ALL
    SELECT '2) State', LEFT(store_id, 2), date,
           SUM(actual_sales), SUM(repeat_last_week), SUM(mint_forecast)
    FROM m5.forecast_results
    GROUP BY LEFT(store_id, 2), date
    UNION ALL
    SELECT '3) Store', store_id, date,
           SUM(actual_sales), SUM(repeat_last_week), SUM(mint_forecast)
    FROM m5.forecast_results
    GROUP BY store_id, date
    UNION ALL
    SELECT '4) Product-Store', store_id || ' ' || item_id, date,
           actual_sales, repeat_last_week, mint_forecast
    FROM m5.forecast_results
), series_error AS (
    SELECT level, series,
           SQRT(AVG(POWER(actual - old_way, 2))) AS rmse_old_way,
           SQRT(AVG(POWER(actual - mint, 2)))    AS rmse_mint
    FROM all_levels
    GROUP BY level, series
)
SELECT level,
       ROUND(AVG(rmse_old_way), 2)                               AS repeat_last_week,
       ROUND(AVG(rmse_mint), 2)                                  AS mint,
       ROUND(100 * (1 - AVG(rmse_mint) / AVG(rmse_old_way)), 1)  AS mint_better_percent
FROM series_error
GROUP BY level
ORDER BY level;

-- Q13. On which days was the forecast most wrong?
--      Plus = we sold more than forecast. Minus = we sold less.
SELECT f.date, c.weekday, c.event_name_1 AS event,
       SUM(f.actual_sales)                                 AS actual,
       ROUND(SUM(f.mint_forecast))                         AS forecast,
       ROUND(SUM(f.actual_sales) - SUM(f.mint_forecast))   AS difference
FROM m5.forecast_results f
JOIN m5.calendar c ON c.date = f.date
GROUP BY f.date, c.weekday, c.event_name_1
ORDER BY ABS(SUM(f.actual_sales) - SUM(f.mint_forecast)) DESC
LIMIT 5;

-- Q14. Can SQL repeat the safety stock from Python?
--      Safety stock covers two risks: a wrong forecast and a late truck.
--      1.645 is the number for 95% service. The biggest difference must be almost 0.
WITH recalculated AS (
    SELECT safety_stock_95 AS python_answer,
           1.645 * SQRT(delivery_days * POWER(forecast_error, 2)
                      + POWER(daily_forecast, 2) * POWER(delivery_days_change, 2)) AS sql_answer
    FROM m5.inventory_policy
)
SELECT COUNT(*)                                       AS product_stores,
       ROUND(AVG(python_answer), 2)                   AS python_average,
       ROUND(AVG(sql_answer), 2)                      AS sql_average,
       ROUND(MAX(ABS(python_answer - sql_answer)), 3) AS biggest_difference
FROM recalculated;

-- Q15. How much more safety stock does 99% service need?
SELECT cat_id,
       ROUND(AVG(safety_stock_95), 1) AS safety_stock_95,
       ROUND(AVG(safety_stock_99), 1) AS safety_stock_99,
       ROUND(100 * (SUM(safety_stock_99) / SUM(safety_stock_95) - 1)) AS extra_percent
FROM m5.inventory_policy
GROUP BY cat_id
ORDER BY cat_id;

-- Q16. Save the order rules for the stores as a VIEW.
--      A view is a saved query. You use it like a table.
--      CEIL rounds up, because a store cannot hold half a unit.
DROP VIEW IF EXISTS m5.store_order_rules;
CREATE VIEW m5.store_order_rules AS
SELECT store_id, item_id, cat_id,
       ROUND(daily_forecast, 1)        AS units_per_day,
       CEIL(reorder_point_95)::INTEGER AS order_when_stock_is,
       order_qty_95                    AS order_this_many,
       order_qty_95 / case_size        AS cases
FROM m5.inventory_policy;

-- Example: the 10 fastest products in store CA_3
SELECT *
FROM m5.store_order_rules
WHERE store_id = 'CA_3'
ORDER BY units_per_day DESC
LIMIT 10;

-- Q17. MAIN RESULT: which stock policy costs the least?
--      The costs use our assumptions (for example $1 per order), so this shows
--      which policy is better. It does not show real savings.
SELECT policy,
       ROUND(stockout_days_percent, 2)                                AS empty_shelf_days_percent,
       ROUND(fill_rate_percent, 2)                                    AS demand_served_percent,
       ROUND(ordering_cost_yr)                                        AS ordering_cost,
       ROUND(holding_cost_yr)                                         AS holding_cost,
       ROUND(lost_profit_yr)                                          AS lost_profit,
       ROUND(ordering_cost_yr + holding_cost_yr + lost_profit_yr)     AS total_cost
FROM m5.simulation_results
ORDER BY total_cost;

-- Q18. Is 99% service worth the extra money?
--      CROSS JOIN puts the 95% line and the 99% line next to each other.
SELECT ROUND(a.lost_units_yr - b.lost_units_yr)                            AS extra_units_sold,
       ROUND((b.ordering_cost_yr + b.holding_cost_yr
            - a.ordering_cost_yr - a.holding_cost_yr)
            / (a.lost_units_yr - b.lost_units_yr), 2)                      AS extra_cost_per_unit,
       ROUND((a.lost_profit_yr - b.lost_profit_yr)
            / (a.lost_units_yr - b.lost_units_yr), 2)                      AS extra_profit_per_unit
FROM m5.simulation_results a
CROSS JOIN m5.simulation_results b
WHERE a.policy = 'New 95%'
  AND b.policy = 'New 99%';

-- Q19. What happens if one order costs more or less than $1?
--      The simulation used $1 per order, so the ordering cost is also
--      the number of orders. We multiply it by each new price.
SELECT o.cost_of_one_order,
       ROUND(SUM(s.ordering_cost_yr * o.cost_of_one_order + s.holding_cost_yr + s.lost_profit_yr)
             FILTER (WHERE s.policy = 'Old rule')) AS old_rule,
       ROUND(SUM(s.ordering_cost_yr * o.cost_of_one_order + s.holding_cost_yr + s.lost_profit_yr)
             FILTER (WHERE s.policy = 'New 95%'))  AS new_95,
       ROUND(SUM(s.ordering_cost_yr * o.cost_of_one_order + s.holding_cost_yr + s.lost_profit_yr)
             FILTER (WHERE s.policy = 'New 99%'))  AS new_99
FROM m5.simulation_results s
CROSS JOIN (VALUES (0.10), (0.25), (0.50), (1.00), (2.00)) AS o (cost_of_one_order)
GROUP BY o.cost_of_one_order
ORDER BY o.cost_of_one_order;




