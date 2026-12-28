import { useState } from "react";
import { useApi } from "../api.js";
import { COLORS, LineChart } from "../charts.jsx";
import { count, day, longDay, percent } from "../format.js";
import { Message, Numbers, Page, Panel, Select, Stats } from "../ui.jsx";

const STATE_NAMES = { CA: "California", TX: "Texas", WI: "Wisconsin" };
const month = (text) => new Date(`${text}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export default function DemandForecast() {
  const [area, setArea] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [item, setItem] = useState("ALL");
  const options = useApi("demand/options").data;
  const { data, error, loading } = useApi(`demand/forecast?area=${area}&category=${category}&item=${item}`);

  const items = (options?.items ?? []).filter((i) => category === "ALL" || i.category === category);
  const digits = data && data.average_day < 100 ? 1 : 0;
  const units = (v) => count(v, digits);

  return (
    <Page title="Demand forecast" intro="Compare real sales with the forecast for 28 days that the model had never seen.">
      <div className="filters">
        <Select label="Stores" value={area} onChange={setArea} options={[
          ["ALL", "All stores"],
          { group: "States", options: (options?.states ?? []).map((s) => [s, STATE_NAMES[s] ?? s]) },
          { group: "Stores", options: (options?.stores ?? []).map((s) => [s, s]) }]} />
        <Select label="Category" value={category} onChange={(c) => { setCategory(c); setItem("ALL"); }}
          options={[["ALL", "All categories"], ...(options?.categories ?? []).map((c) => [c, c])]} />
        <Select label="Product" value={item} onChange={setItem} options={[["ALL", "All products"], ...items.map((i) => [i.item, i.item])]} />
      </div>
      <Message error={error} loading={loading && !data} />

      {data && (
        <div className={loading ? "busy" : ""}>
          <Stats items={[
            { label: "Real sales in 28 days", value: `${count(data.total_actual)} units` },
            { label: "Forecast for 28 days", value: `${count(data.total_mint)} units` },
            { label: "Typical daily error (RMSE)", value: `${count(data.rmse_mint, 1)} units`, note: `Repeating last week: ${count(data.rmse_last_week, 1)}` },
            { label: "Compared with repeating last week", value: data.better_percent == null ? "–" : `${percent(Math.abs(data.better_percent))} ${data.better_percent >= 0 ? "better" : "worse"}` },
          ]} />
          <Panel title="Units sold per day" note={`${longDay(data.dates[0])} to ${longDay(data.dates.at(-1))}`}>
            <LineChart title="Units sold per day" labels={data.dates.map(day)} format={units} series={[
              { name: "Repeat last week", color: COLORS.grey, values: data.last_week, dash: true },
              { name: "Forecast (MinT)", color: COLORS.teal, values: data.mint },
              { name: "Real sales", color: COLORS.ink, values: data.actual }]} />
            <Numbers head={["Day", "Real sales", "Forecast", "Repeat last week"]}
              rows={data.dates.map((d, i) => [longDay(d), count(data.actual[i]), count(data.mint[i], 1), count(data.last_week[i], 1)])} />
          </Panel>
          {data.history.length > 0 && (
            <Panel title="Units sold per week, two years before the forecast" note="This is what the model learned from.">
              <LineChart title="Units sold per week" labels={data.history.map((h) => month(h.week))} format={(v) => count(v)}
                series={[{ name: "Units per week", color: COLORS.blue, values: data.history.map((h) => h.units) }]} />
              <Numbers head={["Week from", "Units"]} rows={data.history.map((h) => [longDay(h.week), count(h.units)])} />
            </Panel>
          )}
        </div>
      )}
    </Page>
  );
}
