import { useState } from "react";
import { useApi } from "../api.js";
import { COLORS, GroupedBars } from "../charts.jsx";
import { count, percent } from "../format.js";
import { PRESETS } from "../policies.js";
import { Message, Numbers, Page, Panel, Select, Stats } from "../ui.jsx";

const SERIES = [{ name: "Everyone", color: COLORS.grey }, { name: "Only people who repaid", color: COLORS.blue }];
const NAMES = { F: "Women", M: "Men" };
const verdict = (ratio) => (ratio >= 0.8 ? "Pass: at least 0.80" : "Problem: under 0.80");

export default function CreditFairness() {
  const [name, setName] = useState("Our policy");
  const { data, error, loading } = useApi("credit/policy", PRESETS[name]);
  const fixes = useApi("credit/summary").data?.age_fixes;
  const chart = (part) => (
    <>
      <GroupedBars max={100} series={SERIES} format={(v) => percent(v, 0)} groups={part.groups.map((g) => ({ name: NAMES[g.group] ?? g.group, values: [g.approved, g.approved_repaid] }))} />
      <Numbers head={["Group", "Approved", "Approved, of people who repaid"]} rows={part.groups.map((g) => [NAMES[g.group] ?? g.group, percent(g.approved), percent(g.approved_repaid)])} />
    </>
  );

  return (
    <Page title={name === "Our policy" ? "Gender passes, but age does not" : "Fairness check"} intro="The scorecard does not use age or gender. We still compare the approval rates, because other signals can be linked to them.">
      <div className="filters"><Select label="Policy" value={name} onChange={setName} options={Object.keys(PRESETS).map((n) => [n, n])} /></div>
      <Message error={error} loading={loading && !data} />
      {data && (
        <div className={loading ? "busy" : ""}>
          <Stats items={[
            { label: "Gender ratio", value: count(data.gender.ratio, 2), note: verdict(data.gender.ratio) },
            { label: "Age ratio", value: count(data.age.ratio, 2), note: verdict(data.age.ratio) },
          ]} />
          <div className="two wide-left">
            <Panel title="Approved people, by age">{chart(data.age)}</Panel>
            <Panel title="Approved people, by gender">{chart(data.gender)}</Panel>
          </div>
        </div>
      )}
      {fixes && (
        <Panel title="Can we close the age gap?" note="Time in the job and external score 1 are linked to age. We built the scorecard again without them, using our policy.">
          <Numbers open head={["Scorecard", "Age ratio", "Strength (Gini)"]} rows={fixes.map((f) => [f.scorecard, count(f.ratio, 2), percent(f.gini)])} />
          <p>Without both signals the ratio rises to 0.75. That is better, but still under 0.80, so this policy is not ready for real customers.</p>
        </Panel>
      )}
    </Page>
  );
}
