import { useState } from "react";
import { call, getKey, useApi } from "../api.js";
import { percent } from "../format.js";
import { Message, Page, Panel } from "../ui.jsx";

// A made-up person. All three tests send the same request, only the key is different.
const PERSON = { income: 180000, loan_amount: 450000, loan_payment: 22000, years_in_job: 9, external_score_2: 0.66, external_score_3: 0.58, bureau_loans: 1 };

export default function CreditSecurity() {
  const { data: health, error, loading } = useApi("health");
  if (!health) return <Page title="API security"><Message error={error} loading={loading} /></Page>;

  return (
    <Page title="API security" intro="The CreditLens API makes loan decisions, so it answers only when a request brings the right access key. Try it.">
      <div className="three">
        <KeyTest title="1. No key" header="(nothing)" apiKey="" button="Send without a key" />
        <KeyTest title="2. Wrong key" header="wrong-key" apiKey="wrong-key" button="Send a wrong key" />
        <KeyTest title="3. Correct key" header={health.demo_key || "your private key"} apiKey={getKey()} button="Send the correct key" />
      </div>
      <div className="two">
        <Panel title="What the API does with a request">
          <ol>
            <li><b>Checks the key.</b> If it is missing or wrong, the API stops with error 401 (not allowed).</li>
            <li><b>Checks the numbers.</b> An impossible value, such as an income below 0, gives error 422 (wrong input).</li>
            <li><b>Makes the decision</b> with the scorecard and the loan rules.</li>
            <li><b>Writes a log line</b> with the request number, the decision and the risk band. The applicant's details are not in it.</li>
          </ol>
        </Panel>
        <Panel title={health.demo_mode ? "This demo uses a public key" : "This portal uses private keys"}>
          {health.demo_mode ? (
            <>
              <p>Everyone can use the key <code>{health.demo_key}</code>, and the portal sends it for you. So this demo shows how the lock works, but it does not keep visitors out.</p>
              <p>That is fine here, because the portal has no names or customer numbers. It has only totals and made-up applicants.</p>
              <p><b>For real use,</b> the owner sets private keys on the server (<code>API_KEYS</code>). The public key then stops working, and the portal asks for a key.</p>
            </>
          ) : <p>The keys are saved on the server. The public demo key does not work here.</p>}
          <p><a href="/api/docs" target="_blank" rel="noreferrer">Open the API documentation</a></p>
        </Panel>
      </div>
    </Page>
  );
}

// Sends a real request to the API and shows what came back
function KeyTest({ title, header, apiKey, button }) {
  const [state, setState] = useState({});

  async function send() {
    setState({ loading: true });
    try {
      setState({ result: await call("credit/decision", PERSON, apiKey) });
    } catch (error) {
      setState({ error });
    }
  }

  const { result, error, loading } = state;
  const blocked = error?.status === 401;
  return (
    <Panel title={title}>
      <p className="note">Request: <code>POST /api/credit/decision</code></p>
      <p className="note">Key: <code>{header}</code></p>
      <button type="button" onClick={send} disabled={loading}>{button}</button>
      <div className="key-result" role="status">
        {loading ? "Sending…" : result ? (
          <>
            <span className="decision large"><i aria-hidden="true">✓</i>Allowed</span>
            <p>The API answered with a decision: <b>{result.decision}</b>, risk of default {percent(result.risk_percent)}.</p>
          </>
        ) : blocked ? (
          <>
            <span className="decision decline large"><i aria-hidden="true">✕</i>Blocked</span>
            <p>Error 401: {error.message}.</p>
          </>
        ) : error ? <Message error={error} /> : <p className="note">The answer of the API will appear here.</p>}
      </div>
    </Panel>
  );
}
