import { useApi } from "../api.js";
import { Bars, COLORS, GroupedBars, LineChart } from "../charts.jsx";
import { count, percent } from "../format.js";
import { SIGNAL_NAMES } from "../signals.js";
import { Message, Numbers, Page, Panel, Stats } from "../ui.jsx";

export default function CreditOverview() {
  const { data, error, loading } = useApi("credit/summary");
  if (!data) return <Page title="CreditLens"><Message error={error} loading={loading} /></Page>;

  const { gini, risk_groups: groups, effect_percent: effect, policy } = data;
  return (
    <Page title="Past payments help, together with the external score"
      intro={`All results are from ${count(data.test_people)} applicants that the scorecard had never seen. "Thin-file" means 0 or 1 loan in the credit bureau.`}>
      <Stats items={[
        { label: "Scorecard strength for thin files (Gini)", value: `${percent(gini.thin_basic)} → ${percent(gini.thin_full)}`, note: "Without and with past payments" },
        { label: "Default rate of approved people", value: percent(policy.decisions.Approve.default_percent), note: `Declined people: ${percent(policy.decisions.Decline.default_percent)}` },
        { label: "Fairness by age", value: count(policy.age.ratio, 2), note: "Problem: it should be at least 0.80" },
      ]} />
      <div className="two">
        <div className="column">
          <Panel title="Past behaviour makes the scorecard stronger" note="Gini: 0% is guessing and 100% is perfect.">
            <GroupedBars max={60} format={(v) => percent(v)} series={[{ name: "Basic data only", color: COLORS.grey }, { name: "With past behaviour", color: COLORS.teal }]}
              groups={[{ name: "All applicants", values: [gini.all_basic, gini.all_full] }, { name: "Thin-file", values: [gini.thin_basic, gini.thin_full] }]} />
          </Panel>
          <Panel title="The predicted risk is close to the real default rate" note="Applicants in 10 equal groups. Group 1 is the safest and group 10 the riskiest.">
            <LineChart title="Default rate by risk group" labels={groups.predicted.map((_, i) => `Group ${i + 1}`)} format={(v) => percent(v, v % 1 ? 1 : 0)} series={[
              { name: "Predicted", color: COLORS.grey, values: groups.predicted, dash: true },
              { name: "Real", color: COLORS.orange, values: groups.actual }]} />
            <Numbers head={["Group", "Predicted", "Real"]} rows={groups.predicted.map((p, i) => [i + 1, percent(p), percent(groups.actual[i])])} />
          </Panel>
        </div>
        <Panel title="What moves the score most" note="Share of the total effect (SHAP). Teal is past behaviour.">
          <Bars rows={Object.entries(effect).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({
            name: SIGNAL_NAMES[name], value, text: percent(value), color: data.behaviour_signals.includes(name) ? COLORS.teal : COLORS.grey }))} />
        </Panel>
      </div>
    </Page>
  );
}
