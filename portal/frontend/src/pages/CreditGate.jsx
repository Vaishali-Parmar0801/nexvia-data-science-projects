import { useEffect, useState } from "react";
import { call, forgetKey, getKey, saveKey } from "../api.js";
import { Message, Page } from "../ui.jsx";

// The credit API always needs an access key.
// In demo mode the portal gets the public demo key and sends it by itself, so visitors see no sign-in.
// If the owner sets private keys (API_KEYS), the portal asks for one here.
export default function CreditGate({ children }) {
  const [state, setState] = useState(getKey() ? "open" : "checking"); // checking, ask or open
  const [key, setKey] = useState("");
  const [error, setError] = useState(null);

  useEffect(() => {
    if (state !== "checking") return;
    call("health")
      .then((health) => {
        if (health.demo_key) saveKey(health.demo_key);
        setState(health.demo_key ? "open" : "ask");
      })
      .catch(setError);
  }, [state]);

  async function signIn(event) {
    event.preventDefault();
    setError(null);
    saveKey(key.trim());
    try {
      await call("credit/summary");
      setState("open");
    } catch (e) {
      forgetKey();
      setError(e.status === 401 ? new Error("This key is not correct. Check it and try again.") : e);
    }
  }

  if (state === "open") return children;
  if (state === "checking") return <Page title="CreditLens"><Message error={error} loading={!error} /></Page>;
  return (
    <Page title="CreditLens" intro="This portal is private. Enter your access key to see the credit pages.">
      <form className="panel sign-in" onSubmit={signIn}>
        <label className="field"><span>Access key</span>
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" required />
        </label>
        <Message error={error} />
        <button type="submit">Open CreditLens</button>
      </form>
    </Page>
  );
}
