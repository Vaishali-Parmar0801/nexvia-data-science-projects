CREATE SCHEMA credit;
SET search_path TO credit;

-- =====================================================================
-- STEP 1: CREATE 7 EMPTY TABLES (one table for each CSV file)
-- INTEGER = whole number | NUMERIC = number with decimals | TEXT = words
-- =====================================================================

-- 1. application_train: one row = one applicant (the main table)
DROP TABLE IF EXISTS application_train;
CREATE TABLE credit.application_train (
    sk_id_curr INTEGER,
    target INTEGER,
    name_contract_type TEXT,
    code_gender TEXT,
    flag_own_car TEXT,
    flag_own_realty TEXT,
    cnt_children INTEGER,
    amt_income_total NUMERIC,
    amt_credit NUMERIC,
    amt_annuity NUMERIC,
    amt_goods_price NUMERIC,
    name_type_suite TEXT,
    name_income_type TEXT,
    name_education_type TEXT,
    name_family_status TEXT,
    name_housing_type TEXT,
    region_population_relative NUMERIC,
    days_birth INTEGER,
    days_employed INTEGER,
    days_registration NUMERIC,
    days_id_publish INTEGER,
    own_car_age NUMERIC,
    flag_mobil INTEGER,
    flag_emp_phone INTEGER,
    flag_work_phone INTEGER,
    flag_cont_mobile INTEGER,
    flag_phone INTEGER,
    flag_email INTEGER,
    occupation_type TEXT,
    cnt_fam_members NUMERIC,
    region_rating_client INTEGER,
    region_rating_client_w_city INTEGER,
    weekday_appr_process_start TEXT,
    hour_appr_process_start INTEGER,
    reg_region_not_live_region INTEGER,
    reg_region_not_work_region INTEGER,
    live_region_not_work_region INTEGER,
    reg_city_not_live_city INTEGER,
    reg_city_not_work_city INTEGER,
    live_city_not_work_city INTEGER,
    organization_type TEXT,
    ext_source_1 NUMERIC,
    ext_source_2 NUMERIC,
    ext_source_3 NUMERIC,
    apartments_avg NUMERIC,
    basementarea_avg NUMERIC,
    years_beginexpluatation_avg NUMERIC,
    years_build_avg NUMERIC,
    commonarea_avg NUMERIC,
    elevators_avg NUMERIC,
    entrances_avg NUMERIC,
    floorsmax_avg NUMERIC,
    floorsmin_avg NUMERIC,
    landarea_avg NUMERIC,
    livingapartments_avg NUMERIC,
    livingarea_avg NUMERIC,
    nonlivingapartments_avg NUMERIC,
    nonlivingarea_avg NUMERIC,
    apartments_mode NUMERIC,
    basementarea_mode NUMERIC,
    years_beginexpluatation_mode NUMERIC,
    years_build_mode NUMERIC,
    commonarea_mode NUMERIC,
    elevators_mode NUMERIC,
    entrances_mode NUMERIC,
    floorsmax_mode NUMERIC,
    floorsmin_mode NUMERIC,
    landarea_mode NUMERIC,
    livingapartments_mode NUMERIC,
    livingarea_mode NUMERIC,
    nonlivingapartments_mode NUMERIC,
    nonlivingarea_mode NUMERIC,
    apartments_medi NUMERIC,
    basementarea_medi NUMERIC,
    years_beginexpluatation_medi NUMERIC,
    years_build_medi NUMERIC,
    commonarea_medi NUMERIC,
    elevators_medi NUMERIC,
    entrances_medi NUMERIC,
    floorsmax_medi NUMERIC,
    floorsmin_medi NUMERIC,
    landarea_medi NUMERIC,
    livingapartments_medi NUMERIC,
    livingarea_medi NUMERIC,
    nonlivingapartments_medi NUMERIC,
    nonlivingarea_medi NUMERIC,
    fondkapremont_mode TEXT,
    housetype_mode TEXT,
    totalarea_mode NUMERIC,
    wallsmaterial_mode TEXT,
    emergencystate_mode TEXT,
    obs_30_cnt_social_circle NUMERIC,
    def_30_cnt_social_circle NUMERIC,
    obs_60_cnt_social_circle NUMERIC,
    def_60_cnt_social_circle NUMERIC,
    days_last_phone_change NUMERIC,
    flag_document_2 INTEGER,
    flag_document_3 INTEGER,
    flag_document_4 INTEGER,
    flag_document_5 INTEGER,
    flag_document_6 INTEGER,
    flag_document_7 INTEGER,
    flag_document_8 INTEGER,
    flag_document_9 INTEGER,
    flag_document_10 INTEGER,
    flag_document_11 INTEGER,
    flag_document_12 INTEGER,
    flag_document_13 INTEGER,
    flag_document_14 INTEGER,
    flag_document_15 INTEGER,
    flag_document_16 INTEGER,
    flag_document_17 INTEGER,
    flag_document_18 INTEGER,
    flag_document_19 INTEGER,
    flag_document_20 INTEGER,
    flag_document_21 INTEGER,
    amt_req_credit_bureau_hour NUMERIC,
    amt_req_credit_bureau_day NUMERIC,
    amt_req_credit_bureau_week NUMERIC,
    amt_req_credit_bureau_mon NUMERIC,
    amt_req_credit_bureau_qrt NUMERIC,
    amt_req_credit_bureau_year NUMERIC
);

-- 2. bureau: one row = one loan with another lender
CREATE TABLE credit.bureau (
    sk_id_curr INTEGER,
    sk_id_bureau INTEGER,
    credit_active TEXT,
    credit_currency TEXT,
    days_credit INTEGER,
    credit_day_overdue INTEGER,
    days_credit_enddate NUMERIC,
    days_enddate_fact NUMERIC,
    amt_credit_max_overdue NUMERIC,
    cnt_credit_prolong INTEGER,
    amt_credit_sum NUMERIC,
    amt_credit_sum_debt NUMERIC,
    amt_credit_sum_limit NUMERIC,
    amt_credit_sum_overdue NUMERIC,
    credit_type TEXT,
    days_credit_update INTEGER,
    amt_annuity NUMERIC
);

-- 3. bureau_balance: one row = one month of one bureau loan
CREATE TABLE credit.bureau_balance (
    sk_id_bureau INTEGER,
    months_balance INTEGER,
    status TEXT
);
-- 4. previous_application: one row = one earlier Home Credit application
CREATE TABLE credit.previous_application (
    sk_id_prev INTEGER,
    sk_id_curr INTEGER,
    name_contract_type TEXT,
    amt_annuity NUMERIC,
    amt_application NUMERIC,
    amt_credit NUMERIC,
    amt_down_payment NUMERIC,
    amt_goods_price NUMERIC,
    weekday_appr_process_start TEXT,
    hour_appr_process_start INTEGER,
    flag_last_appl_per_contract TEXT,
    nflag_last_appl_in_day INTEGER,
    rate_down_payment NUMERIC,
    rate_interest_primary NUMERIC,
    rate_interest_privileged NUMERIC,
    name_cash_loan_purpose TEXT,
    name_contract_status TEXT,
    days_decision INTEGER,
    name_payment_type TEXT,
    code_reject_reason TEXT,
    name_type_suite TEXT,
    name_client_type TEXT,
    name_goods_category TEXT,
    name_portfolio TEXT,
    name_product_type TEXT,
    channel_type TEXT,
    sellerplace_area INTEGER,
    name_seller_industry TEXT,
    cnt_payment NUMERIC,
    name_yield_group TEXT,
    product_combination TEXT,
    days_first_drawing NUMERIC,
    days_first_due NUMERIC,
    days_last_due_1st_version NUMERIC,
    days_last_due NUMERIC,
    days_termination NUMERIC,
    nflag_insured_on_approval NUMERIC
);
-- 5. pos_cash_balance: one row = one month of one shop/cash loan
CREATE TABLE credit.pos_cash_balance (
    sk_id_prev INTEGER,
    sk_id_curr INTEGER,
    months_balance INTEGER,
    cnt_instalment NUMERIC,
    cnt_instalment_future NUMERIC,
    name_contract_status TEXT,
    sk_dpd INTEGER,
    sk_dpd_def INTEGER
);

-- 6. credit_card_balance: one row = one month of one credit card
CREATE TABLE credit.credit_card_balance (
    sk_id_prev INTEGER,
    sk_id_curr INTEGER,
    months_balance INTEGER,
    amt_balance NUMERIC,
    amt_credit_limit_actual INTEGER,
    amt_drawings_atm_current NUMERIC,
    amt_drawings_current NUMERIC,
    amt_drawings_other_current NUMERIC,
    amt_drawings_pos_current NUMERIC,
    amt_inst_min_regularity NUMERIC,
    amt_payment_current NUMERIC,
    amt_payment_total_current NUMERIC,
    amt_receivable_principal NUMERIC,
    amt_recivable NUMERIC,
    amt_total_receivable NUMERIC,
    cnt_drawings_atm_current NUMERIC,
    cnt_drawings_current INTEGER,
    cnt_drawings_other_current NUMERIC,
    cnt_drawings_pos_current NUMERIC,
    cnt_instalment_mature_cum NUMERIC,
    name_contract_status TEXT,
    sk_dpd INTEGER,
    sk_dpd_def INTEGER
);

-- 7. installments_payments: one row = one payment
CREATE TABLE credit.installments_payments (
    sk_id_prev INTEGER,
    sk_id_curr INTEGER,
    num_instalment_version NUMERIC,
    num_instalment_number INTEGER,
    days_instalment NUMERIC,
    days_entry_payment NUMERIC,
    amt_instalment NUMERIC,
    amt_payment NUMERIC
);

-- "Stop and import the 7 CSV files first"
-- =====================================================================
-- STEP 2: CHECK THE RAW DATA (notebook sections 2, 4 and 5)
-- Run one query at a time in pgAdmin: select it, then press F5.
-- =====================================================================

-- 2.1 Look at a few rows
SELECT sk_id_curr, target, code_gender, amt_income_total, amt_credit, days_birth
FROM credit.application_train
LIMIT 5;

-- 2.2 How many people repaid (0) and defaulted (1)?
SELECT target,
       COUNT(*) AS applicants,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS percent
FROM credit.application_train
GROUP BY target
ORDER BY target;

-- 2.3 Is any applicant repeated? (no rows in the result = no duplicates)
SELECT sk_id_curr, COUNT(*) AS times_found
FROM credit.application_train
GROUP BY sk_id_curr
HAVING COUNT(*) > 1;

-- 2.4 Count the strange values you found in the notebook
SELECT COUNT(*) FILTER (WHERE days_employed = 365243)       AS fake_job_days,
       COUNT(*) FILTER (WHERE code_gender = 'XNA')          AS unknown_gender,
       COUNT(*) FILTER (WHERE amt_income_total > 10000000)  AS very_high_income
FROM credit.application_train;

-- 2.5 Missing values: COUNT(*) counts all rows, COUNT(column) skips empty ones
SELECT ROUND(100.0 * (COUNT(*) - COUNT(ext_source_1))    / COUNT(*), 1) AS score_1_missing_percent,
       ROUND(100.0 * (COUNT(*) - COUNT(ext_source_2))    / COUNT(*), 1) AS score_2_missing_percent,
       ROUND(100.0 * (COUNT(*) - COUNT(ext_source_3))    / COUNT(*), 1) AS score_3_missing_percent,
       ROUND(100.0 * (COUNT(*) - COUNT(occupation_type)) / COUNT(*), 1) AS job_missing_percent
FROM credit.application_train;

-- =====================================================================
-- STEP 3: CLEAN THE DATA AND BUILD ONE FINAL TABLE (notebook 6, 7 and 8)
--
-- Idea: a history table has MANY rows per person. First we turn it into
-- ONE row per person (GROUP BY). Then we join it to the applicants.
-- You can run the whole file at once.
-- =====================================================================

-- 3.1 Bureau: how many loans does each person have with other lenders?
CREATE TABLE credit.bureau_features AS
SELECT sk_id_curr,
       COUNT(*) AS bureau_loans
FROM credit.bureau
GROUP BY sk_id_curr;

-- 3.2 Past applications: how many were refused?
--     CASE gives 1 for refused and 0 for the rest, so AVG gives the share refused
CREATE TABLE credit.previous_features AS
SELECT sk_id_curr,
       COUNT(*) AS past_applications,
       AVG(CASE WHEN name_contract_status = 'Refused' THEN 1 ELSE 0 END) AS refused_rate
FROM credit.previous_application
GROUP BY sk_id_curr;

-- 3.3 Shop/cash loans: was this person ever late? (small debts ignored)
CREATE TABLE credit.pos_features AS
SELECT sk_id_curr,
       CASE WHEN MAX(sk_dpd_def) > 0 THEN 1 ELSE 0 END AS pos_ever_late
FROM credit.pos_cash_balance
GROUP BY sk_id_curr;

-- 3.4 Credit card: how much of the limit is used?
--     NULLIF turns a zero limit into empty, because we cannot divide by zero
CREATE TABLE credit.card_features AS
SELECT sk_id_curr,
       AVG(amt_balance) / NULLIF(AVG(amt_credit_limit_actual), 0) AS card_use
FROM credit.credit_card_balance
GROUP BY sk_id_curr;

-- 3.5 Instalments: how often did this person pay late, or in parts?
CREATE TABLE credit.installment_features AS
SELECT sk_id_curr,
       COUNT(*) AS instalments,
       AVG(CASE WHEN days_entry_payment > days_instalment THEN 1 ELSE 0 END) AS late_rate,
       AVG(CASE WHEN amt_payment < amt_instalment THEN 1 ELSE 0 END)         AS paid_in_parts_rate
FROM credit.installments_payments
GROUP BY sk_id_curr;

-- 3.6 Join everything: one row per applicant
--     LEFT JOIN keeps every applicant, even when there is no history
--     COALESCE(x, 0) means: if x is empty, use 0
CREATE TABLE credit.applicant_features AS
SELECT a.sk_id_curr,
       a.target,
       NULLIF(a.code_gender, 'XNA')                    AS gender,
       -a.days_birth / 365.25                          AS age_years,
       -NULLIF(a.days_employed, 365243) / 365.25       AS years_employed,
       a.name_income_type                              AS income_type,
       a.amt_income_total                              AS income,
       a.amt_credit                                    AS loan_amount,
       a.amt_annuity                                   AS loan_payment,
       a.ext_source_2                                  AS external_score_2,
       a.ext_source_3                                  AS external_score_3,
       COALESCE(b.bureau_loans, 0)                     AS bureau_loans,
       CASE WHEN COALESCE(b.bureau_loans, 0) <= 1
            THEN 'Thin-file' ELSE 'Thick-file' END     AS file_type,
       COALESCE(p.past_applications, 0)                AS past_applications,
       p.refused_rate,
       s.pos_ever_late,
       c.card_use,
       COALESCE(i.instalments, 0)                      AS instalments,
       i.late_rate,
       i.paid_in_parts_rate
FROM credit.application_train a
LEFT JOIN credit.bureau_features      b ON b.sk_id_curr = a.sk_id_curr
LEFT JOIN credit.previous_features    p ON p.sk_id_curr = a.sk_id_curr
LEFT JOIN credit.pos_features         s ON s.sk_id_curr = a.sk_id_curr
LEFT JOIN credit.card_features        c ON c.sk_id_curr = a.sk_id_curr
LEFT JOIN credit.installment_features i ON i.sk_id_curr = a.sk_id_curr;

-- 3.7 A primary key means: this ID is never empty and never repeated.
--     If the joins had made duplicates, this line would give an error.
ALTER TABLE credit.applicant_features ADD PRIMARY KEY (sk_id_curr);

-- 3.8 Check: both numbers must be 307,511
SELECT COUNT(*) AS total_rows, COUNT(DISTINCT sk_id_curr) AS unique_applicants
FROM credit.applicant_features;

-- =====================================================================
-- STEP 4: ANSWER THE BUSINESS QUESTIONS (notebook sections 9 and 11)
-- Run one query at a time in pgAdmin: select it, then press F5.
--
-- target is 1 for default and 0 for repaid,
-- so AVG(target) * 100 is the default rate in percent.
-- =====================================================================

-- Q1. What is the overall default rate?
SELECT COUNT(*)                    AS applicants,
       SUM(target)                 AS defaulters,
       ROUND(100 * AVG(target), 2) AS default_rate
FROM credit.applicant_features;

-- Q2. Do thin-file applicants default more often?
SELECT file_type,
       COUNT(*)                    AS applicants,
       ROUND(100 * AVG(target), 2) AS default_rate
FROM credit.applicant_features
GROUP BY file_type
ORDER BY default_rate DESC;

-- Q3. How does risk change with the number of bureau loans?
SELECT CASE WHEN bureau_loans = 0   THEN '1) No loans'
            WHEN bureau_loans = 1   THEN '2) 1 loan'
            WHEN bureau_loans <= 3  THEN '3) 2-3 loans'
            WHEN bureau_loans <= 6  THEN '4) 4-6 loans'
            WHEN bureau_loans <= 10 THEN '5) 7-10 loans'
            ELSE '6) Over 10 loans' END AS loan_group,
       COUNT(*)                         AS applicants,
       ROUND(100 * AVG(target), 2)      AS default_rate
FROM credit.applicant_features
GROUP BY loan_group
ORDER BY loan_group;

-- Q4. Are thin-file people riskier only because they are younger?
--     Compare the two groups inside the same age group.
SELECT CASE WHEN age_years < 30 THEN 'Under 30'
            WHEN age_years < 40 THEN '30-39'
            WHEN age_years < 50 THEN '40-49'
            WHEN age_years < 60 THEN '50-59'
            ELSE '60+' END AS age_group,
       ROUND(100 * AVG(target) FILTER (WHERE file_type = 'Thin-file'), 2)  AS thin_default_rate,
       ROUND(100 * AVG(target) FILTER (WHERE file_type = 'Thick-file'), 2) AS thick_default_rate
FROM credit.applicant_features
GROUP BY age_group
ORDER BY MIN(age_years);

-- Q5. Which income types are riskier than average?
--     WHERE filters rows before grouping. HAVING filters groups after grouping.
--     The small query in brackets works out the overall average.
SELECT income_type,
       COUNT(*)                    AS applicants,
       ROUND(100 * AVG(target), 2) AS default_rate
FROM credit.applicant_features
GROUP BY income_type
HAVING COUNT(*) >= 1000
   AND AVG(target) > (SELECT AVG(target) FROM credit.applicant_features)
ORDER BY default_rate DESC;

-- Q6. Thin-file only: does paying late show higher risk?
SELECT CASE WHEN late_rate IS NULL THEN '5) No record'
            WHEN late_rate = 0     THEN '1) Never late'
            WHEN late_rate <= 0.10 THEN '2) Up to 10% late'
            WHEN late_rate <= 0.30 THEN '3) 10-30% late'
            ELSE '4) Over 30% late' END AS late_group,
       COUNT(*)                         AS applicants,
       ROUND(100 * AVG(target), 2)      AS default_rate
FROM credit.applicant_features
WHERE file_type = 'Thin-file'
GROUP BY late_group
ORDER BY late_group;

-- Q7. Save the warning signs as a VIEW.
--     A view is a saved query. You use it like a table.
--     An empty value (no record) gives no warning sign.
CREATE OR REPLACE VIEW credit.thin_file_risk AS
SELECT *,
       CASE WHEN late_rate          > 0.10 THEN 1 ELSE 0 END
     + CASE WHEN paid_in_parts_rate > 0.10 THEN 1 ELSE 0 END
     + CASE WHEN refused_rate       > 0.10 THEN 1 ELSE 0 END
     + CASE WHEN card_use           > 0.70 THEN 1 ELSE 0 END AS warning_signs
FROM credit.applicant_features
WHERE file_type = 'Thin-file';

-- Q8. MAIN RESULT: does risk go up with each extra warning sign?
SELECT CASE WHEN late_rate IS NULL AND refused_rate IS NULL AND card_use IS NULL
                 THEN 'No history'
            WHEN warning_signs = 0 THEN '0 signs'
            WHEN warning_signs = 1 THEN '1 sign'
            WHEN warning_signs = 2 THEN '2 signs'
            ELSE '3-4 signs' END                               AS warning_group,
       COUNT(*)                                                AS applicants,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1)      AS percent_of_people,
       ROUND(100 * AVG(target), 2)                             AS default_rate
FROM credit.thin_file_risk
GROUP BY warning_group
ORDER BY warning_group;

-- Q9. What happens if we review everyone with 2 or more warning signs?
--     WITH makes a small temporary result that the next SELECT can use.
WITH decisions AS (
    SELECT target,
           CASE WHEN warning_signs >= 2 THEN 'Review' ELSE 'Normal process' END AS decision
    FROM credit.thin_file_risk
)
SELECT decision,
       COUNT(*)                                                AS applicants,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1)      AS percent_of_people,
       ROUND(100.0 * SUM(target) / SUM(SUM(target)) OVER (), 1) AS percent_of_defaulters,
       ROUND(100 * AVG(target), 2)                             AS default_rate
FROM decisions
GROUP BY decision
ORDER BY default_rate DESC;

-- Q10. Do warning signs still help when we already know the external score?
--      NTILE(4) sorts people by score and cuts them into 4 equal groups.
WITH score_groups AS (
    SELECT target,
           warning_signs,
           NTILE(4) OVER (ORDER BY external_score_2, sk_id_curr) AS score_group
    FROM credit.thin_file_risk
    WHERE external_score_2 IS NOT NULL
)
SELECT score_group,                                 -- 1 = lowest score, 4 = highest
       COUNT(*) AS applicants,
       ROUND(100 * AVG(target) FILTER (WHERE warning_signs <= 1), 2) AS rate_0_to_1_signs,
       ROUND(100 * AVG(target) FILTER (WHERE warning_signs >= 2), 2) AS rate_2_or_more_signs
FROM score_groups
GROUP BY score_group
ORDER BY score_group;


