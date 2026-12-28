import { useState } from "react";
import { useApi } from "../api.js";
import { Bars, COLORS } from "../charts.jsx";
import { count, percent } from "../format.js";
import { OUR_POLICY, PRESETS } from "../policies.js";
import { Decision, Message, Numbers, Page, Panel, Select, Slider, Stats } from "../ui.jsx";

const DECISIONS = ["Approve", "Review", "Decline"].map((d) => [d, d]);
const percents = (list) => list.map((v) => [v, `${Math.round(v * 100)}%`]);

export default function CreditPolicy() {
  const [p, setP] = useState(OUR_POLICY);
  const set = (name) => (value) => setP((old) => ({ ...old, [name]: value }));
  const setNumber = (name) => (value) => set(name)(Number(value));
  const { data, error, loading } = useApi("credit/policy", p, 300);
  const now = JSON.stringify(p);

  return (
    <Page title="Policy what-if" intro="Change the loan rules and see what they would decide for 92,254 applicants from the past.">
      <div className="examples"><span>Start from:</span>
        {Object.entries(PRESETS).map(([name, preset]) => (
          <button key={name} type="button" className="plain" aria-pressed={JSON.stringify(preset) === now} onClick={() => setP(preset)}>{name}</button>
        ))}
      </div>
        <Panel className="controls">
          {["a", "b", "c", "d"].map((b) => (
            <Slider key={b} label={`Band ${b.toUpperCase()}: risk up to`} value={Math.round(p[`${b}_max`] * 100)} min={1} max={30}
              onChange={(v) => set(`${b}_max`)(v / 100)} show={(v) => `${v}%`} />
          ))}
          <Select label="Decision for band C" value={p.c_decision} onChange={set("c_decision")} options={DECISIONS} />
          <Select label="Decision for band D" value={p.d_decision} onChange={set("d_decision")} options={DECISIONS} />
          <Select label="Decline if paid late over" value={p.max_late_rate} onChange={setNumber("max_late_rate")} options={percents([0.3, 0.4, 0.5, 0.6])} />
          <Select label="Review if payment over (of income)" value={p.burden_review} onChange={setNumber("burden_review")} options={percents([0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6])} />
          <Select label="Decline if payment over (of income)" value={p.burden_decline} onChange={setNumber("burden_decline")} options={percents([0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6])} />
          <Select label="Review thin files, warning signs" value={p.signs_review} onChange={setNumber("signs_review")} options={[[1, "1 or more"], [2, "2 or more"], [3, "3 or more"], [4, "4"], [5, "Rule off"]]} />
          <p className="note">Bands A and B are always approved. Band E is everyone above band D and is declined.</p>
        </Panel>

        <div className={loading && data ? "busy" : ""}>
          <Message error={error} loading={loading && !data} />
          {data && !error && (
            <>
              <Stats items={[
                { label: "Approved", value: percent(data.decisions.Approve.percent), note: `${percent(data.decisions.Approve.default_percent)} of them default` },
                { label: "Sent to review", value: percent(data.decisions.Review.percent), note: `${count(data.decisions.Review.people)} people` },
                { label: "Declined", value: percent(data.decisions.Decline.percent), note: `${percent(data.decisions.Decline.default_percent)} of them default` },
              ]} />
              <div className="two wide-left">
              <Panel title="Default rate by risk band">
                <Bars rows={data.bands.map((b) => ({ name: `Band ${b.band}`, value: b.default_percent ?? 0, text: percent(b.default_percent), color: COLORS.orange }))} />
                <Numbers open head={["Band", "Decision", "Applicants", "Share", "Default rate", "Example interest"]}
                  rows={data.bands.map((b) => [b.band, <Decision key="d" value={b.decision} />, count(b.people), percent(b.percent), percent(b.default_percent), b.decision === "Decline" ? "–" : b.interest ?? "–"])} />
              </Panel>
              <Panel title="Is this policy fair?" note="Lowest approval rate divided by the highest. It should be at least 0.80.">
                <Numbers open head={["Compared by", "Ratio", "Result"]} rows={[["Gender", data.gender.ratio], ["Age", data.age.ratio]].map(([name, ratio]) =>
                  [name, count(ratio, 2), ratio == null ? "–" : ratio >= 0.8 ? "✓ Pass" : "! Problem"])} />
              </Panel>
              </div>
            </>
          )}
        </div>
    </Page>
  );
}
