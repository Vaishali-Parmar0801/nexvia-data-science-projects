import { useState } from "react";
import { call } from "../api.js";
import { PushBars } from "../charts.jsx";
import { percent } from "../format.js";
import { SIGNAL_NAMES } from "../signals.js";
import { Decision, Message, Page, Panel, Stats } from "../ui.jsx";

// [name in the API, label, help text, step, may be empty]
const FORM = [
  { title: "Loan and income", fields: [
    ["income", "Income", "Same period as payment", 1], ["loan_amount", "Loan amount", "", 1], ["loan_payment", "Loan payment", "", 1],
    ["years_in_job", "Years in the current job", "Empty if not working", 0.1, true]] },
  { title: "Credit bureau and external scores", fields: [
    ["external_score_1", "External score 1", "0 to 1", 0.01, true], ["external_score_2", "External score 2", "0 to 1", 0.01, true],
    ["external_score_3", "External score 3", "0 to 1", 0.01, true], ["bureau_loans", "Loans with other lenders", "0 or 1 means thin-file", 1],
    ["bureau_debt", "Average debt per loan", "With other lenders", 1, true]] },
  { title: "Past behaviour with Home Credit", fields: [
    ["late_percent", "Paid late (%)", "Of past instalments", 0.1, true], ["days_late", "Average days late", "", 0.1, true],
    ["parts_percent", "Paid in parts (%)", "Of past instalments", 0.1, true], ["refused_percent", "Refused (%)", "Of past applications", 0.1, true],
    ["card_use_percent", "Card limit used (%)", "", 0.1, true]] },
];

// Made-up people, not rows from the data
const EXAMPLES = {
  "Reliable payer": { income: 180000, loan_amount: 450000, loan_payment: 22000, years_in_job: 9, external_score_1: 0.62, external_score_2: 0.66, external_score_3: 0.58, bureau_loans: 1, bureau_debt: 0, late_percent: 0, days_late: 0, parts_percent: 0, refused_percent: 0, card_use_percent: 12 },
  "Mixed history": { income: 135000, loan_amount: 500000, loan_payment: 27000, years_in_job: 3, external_score_1: "", external_score_2: 0.5, external_score_3: 0.45, bureau_loans: 1, bureau_debt: 60000, late_percent: 18, days_late: 1.5, parts_percent: 14, refused_percent: 25, card_use_percent: "" },
  "High risk": { income: 112000, loan_amount: 540000, loan_payment: 30000, years_in_job: 0.6, external_score_1: 0.2, external_score_2: 0.15, external_score_3: 0.18, bureau_loans: 0, bureau_debt: "", late_percent: 38, days_late: 6, parts_percent: 32, refused_percent: 50, card_use_percent: 92 },
};

export default function CreditApplicant() {
  const [form, setForm] = useState(EXAMPLES["Reliable payer"]);
  const [state, setState] = useState({});
  const change = (values) => { setForm(values); setState({}); }; // an old answer must not stay next to new numbers

  async function submit(event) {
    event.preventDefault();
    setState({ loading: true });
    try {
      const numbers = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v === "" ? null : Number(v)]));
      setState({ result: await call("credit/decision", numbers) });
    } catch (error) {
      setState({ error });
    }
  }

  return (
    <Page title="Check an applicant" intro="Fill in the form to get a score, a decision and the reasons. Leave a box empty when there is no record.">
      <div className="examples"><span>Start with a made-up example:</span>
        {Object.entries(EXAMPLES).map(([name, values]) => <button key={name} type="button" className="plain" onClick={() => change(values)}>{name}</button>)}
      </div>
      <div className="two wide-left">
        <form className="panel" onSubmit={submit}>
          {FORM.map(({ title, fields }) => (
            <fieldset key={title}>
              <legend>{title}</legend>
              {fields.map(([name, label, help, step, optional]) => (
                <label className="field" key={name}><span>{label}</span>
                  <input type="number" min="0" step="any" inputMode={step < 1 ? "decimal" : "numeric"} required={!optional} placeholder={optional ? "No record" : ""}
                    value={form[name]} onChange={(e) => change({ ...form, [name]: e.target.value })} />
                  {help && <small>{help}</small>}
                </label>
              ))}
            </fieldset>
          ))}
          <button type="submit" disabled={state.loading}>{state.loading ? "Checking…" : "Get the decision"}</button>
        </form>
        <div aria-live="polite">
          <Message error={state.error} loading={state.loading} />
          {state.result ? <Result r={state.result} /> : !state.error && !state.loading && (
            <Panel className="empty"><p>The decision will appear here. Age and gender are not asked, because the scorecard does not use them.</p></Panel>
          )}
        </div>
      </div>
    </Page>
  );
}

function Result({ r }) {
  return (
    <Panel>
      <Decision value={r.decision} large />
      <Stats items={[
        { label: "Score", value: r.score, note: "More points mean a safer person" },
        { label: "Risk of default", value: percent(r.risk_percent) },
        { label: "Risk band", value: r.band, note: r.interest ? `Example interest rate: ${r.interest}` : undefined },
      ]} />
      <p>{r.file_type}, {r.warning_signs} warning {r.warning_signs === 1 ? "sign" : "signs"}. The loan payment is {percent(r.payment_burden_percent)} of income.</p>
      {r.rules.length > 0 && <><h3>Rules that apply</h3><ul>{r.rules.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {r.reasons.length > 0 && <><h3>Main reasons to tell the applicant</h3><ol>{r.reasons.map((x) => <li key={x}>{x}</li>)}</ol></>}
      <h3>What moved this score</h3>
      <PushBars rows={r.signals.map((s) => ({ name: SIGNAL_NAMES[s.name], value: s.push }))} />
      <p className="note">Request {r.request_id}. This is a demo and not a real credit decision.</p>
    </Panel>
  );
}
