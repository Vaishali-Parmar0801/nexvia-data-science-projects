import { useApi } from "../api.js";
import { Bars, COLORS, StackedBars } from "../charts.jsx";
import { count, longDay, money, percent } from "../format.js";
import { Message, Numbers, Page, Panel, Stats } from "../ui.jsx";

export const COST_PARTS = [
  { name: "Ordering", color: COLORS.grey, text: "#13233a" },
  { name: "Keeping stock", color: COLORS.blue, text: "#fff" },
  { name: "Lost profit, empty shelf", color: COLORS.orange, text: "#13233a" },
];

export default function DemandOverview() {
  const { data, error, loading } = useApi("demand/summary");
  if (!data) return <Page title="DemandPulse"><Message error={error} loading={loading} /></Page>;

  const [old, best] = data.policies;
  return (
    <Page title="Fewer empty shelves, at about half the cost"
      intro={`Results for ${data.products} products in ${data.stores} Walmart stores. The new rule gives every product its own reorder point.`}>
      <Stats items={[
        { label: "Days with an empty shelf", value: `${percent(old.stockout_days_percent, 2)} → ${percent(best.stockout_days_percent, 2)}`, note: `${percent(100 * (1 - best.stockout_days_percent / old.stockout_days_percent), 0)} fewer` },
        { label: "Total cost per year", value: `${money(old.total_cost_yr)} → ${money(best.total_cost_yr)}`, note: "Ordering, keeping stock and lost profit" },
        { label: "Forecast error, all stores together", value: `${percent(100 * (1 - data.rmse_mint / data.rmse_last_week))} smaller`, note: "Compared with repeating last week" },
      ]} />

      <div className="two wide-left">
      <Panel title="The 95% rule costs the least" note={`Cost per year for ${count(data.product_stores)} product-store pairs, from a simulation of 182 days, played 100 times.`}>
        <StackedBars parts={COST_PARTS} format={(v) => `$${Math.round(v / 1000)}k`}
          rows={data.policies.map((p) => ({ name: p.policy, parts: [p.ordering_cost_yr, p.holding_cost_yr, p.lost_profit_yr], text: money(p.total_cost_yr) }))} />
        <p>The 99% rule has even fewer empty shelves, but the extra orders cost more than the extra sales earn.</p>
        <Numbers head={["Rule", "Ordering", "Keeping stock", "Lost profit", "Total", "Empty-shelf days", "Demand served"]}
          rows={data.policies.map((p) => [p.policy, money(p.ordering_cost_yr), money(p.holding_cost_yr), money(p.lost_profit_yr), money(p.total_cost_yr), percent(p.stockout_days_percent, 2), percent(p.fill_rate_percent)])} />
      </Panel>

      <Panel title="Days with an empty shelf" note="Share of all product-days in the simulation.">
        <Bars rows={data.policies.map((p, i) => ({ name: p.policy, value: p.stockout_days_percent, text: percent(p.stockout_days_percent, 2), color: i ? COLORS.teal : COLORS.grey }))} />
        <p>With the new rule, a product runs out on fewer than 1 in 100 days.</p>
      </Panel>
      </div>

      <p className="note">Order costs, delivery times, space and case sizes are assumptions, so the dollars show which rule is better. They are not real savings. The forecast covers {longDay(data.first_day)} to {longDay(data.last_day)}.</p>
    </Page>
  );
}
