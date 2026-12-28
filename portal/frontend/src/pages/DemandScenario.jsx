import { useState } from "react";
import { useApi } from "../api.js";
import { Bars, COLORS, StackedBars } from "../charts.jsx";
import { count, money, percent } from "../format.js";
import { Message, Numbers, Page, Panel, Select, Slider } from "../ui.jsx";
import { COST_PARTS } from "./DemandOverview.jsx";

const START = { store: "CA_1", service: 95, order_cost: 1, demand_change: 0, extra_days: 0, plan_updated: true };
const signed = (v, unit) => `${v > 0 ? "+" : ""}${v}${unit}`;

export default function DemandScenario() {
  const [s, setS] = useState(START);
  const set = (name) => (value) => setS((old) => ({ ...old, [name]: value }));
  const stores = useApi("demand/options").data?.stores ?? ["CA_1"];
  const { data, error, loading } = useApi("demand/scenario", s, 350);

  const [old, normal, mine] = data?.results ?? [];
  const saving = mine && normal.total_cost - mine.total_cost;
  const changed = s.demand_change !== 0 || s.extra_days !== 0;

  return (
    <Page title="What-if scenarios" intro="Change the situation or your plan. The portal plays 182 days in the store, 100 times, and shows what happens.">
      <Panel className="controls">
          <Select label="Store" value={s.store} onChange={set("store")} options={stores.map((x) => [x, x])} />
          <Slider label="Demand" value={s.demand_change} onChange={set("demand_change")} min={-50} max={100} step={5} show={(v) => (v ? signed(v, "%") : "No change")} />
          <Slider label="Delivery time" value={s.extra_days} onChange={set("extra_days")} min={-2} max={4} show={(v) => (v ? signed(v, Math.abs(v) === 1 ? " day" : " days") : "No change")} />
          <Slider label="Cost of one order" value={s.order_cost} onChange={set("order_cost")} min={0.1} max={5} step={0.1} show={(v) => money(v, 2)} />
          <Slider label="Service level of your plan" value={s.service} onChange={set("service")} min={85} max={99} show={(v) => `${v}%`} />
          <label className="check">
            <input type="checkbox" checked={s.plan_updated} onChange={(e) => set("plan_updated")(e.target.checked)} />
            My plan already knows about the change in demand and delivery
          </label>
          <button type="button" className="plain" onClick={() => setS({ ...START, store: s.store })}>Reset settings</button>
      </Panel>

        <div className={loading && data ? "busy" : ""}>
          <Message error={error} loading={loading && !data} />
          {data && (
            <>
              <p className="answer" role="status">
                {Math.abs(saving) < 1
                  ? `Your plan is the same as the normal plan. It costs ${money(mine.total_cost)} per year.`
                  : `Your plan costs ${money(Math.abs(saving))} ${saving > 0 ? "less" : "more"} per year than the normal plan, with ${percent(mine.empty_shelf_percent, 2)} empty-shelf days instead of ${percent(normal.empty_shelf_percent, 2)}.`}
              </p>
              {!data.fits_in_store && <p className="message error">The safety stock of this plan needs more space than the store has. Try a lower service level.</p>}
              <div className="two wide-left">
              <Panel title={`Cost per year in store ${s.store}`} note="All plans get the same customers and the same deliveries, so the comparison is fair.">
                <StackedBars parts={COST_PARTS} format={(v) => `$${(v / 1000).toFixed(1)}k`}
                  rows={data.results.map((r) => ({ name: r.name, parts: [r.ordering_cost, r.holding_cost, r.lost_profit], text: money(r.total_cost) }))} />
                <Numbers head={["Plan", "Ordering", "Keeping stock", "Lost profit", "Total", "Empty-shelf days", "Demand served"]}
                  rows={data.results.map((r) => [r.name, money(r.ordering_cost), money(r.holding_cost), money(r.lost_profit), money(r.total_cost), percent(r.empty_shelf_percent, 2), percent(r.demand_served_percent)])} />
              </Panel>
              <Panel title="Days with an empty shelf">
                <Bars rows={data.results.map((r, i) => ({ name: r.name, value: r.empty_shelf_percent, text: percent(r.empty_shelf_percent, 2), color: [COLORS.grey, COLORS.blue, COLORS.teal][i] }))} />
              </Panel>
              </div>
              <p className="note">
                Your plan keeps {count(data.average_safety_stock, 1)} units of safety stock and orders {count(data.average_order_size, 1)} units at a time, on average per product.
                {changed && " The normal plan and the old rule do not know about the change."} One store is simulated here, so the numbers differ a little from its share in the full 10-store run.
              </p>
            </>
          )}
        </div>
    </Page>
  );
}
