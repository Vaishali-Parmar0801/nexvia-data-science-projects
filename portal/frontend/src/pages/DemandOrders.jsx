import { useEffect, useState } from "react";
import { call, useApi } from "../api.js";
import { count, money } from "../format.js";
import { Message, Page, Select, Stats } from "../ui.jsx";

function download(name, rows) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\r\n")], { type: "text/csv" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// A stock file has the columns item, stock and (if you want) on_order
function readStockFile(text) {
  const [head, ...lines] = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((l) => l.split(/[,;]/).map((c) => c.trim().replace(/^"|"$/g, "")));
  const place = (name) => head.map((h) => h.toLowerCase()).indexOf(name);
  const [item, stock, coming] = ["item", "stock", "on_order"].map(place);
  if (item < 0 || stock < 0) throw new Error("The file needs the columns item and stock. Download the template to see an example.");
  const result = { stock: {}, on_order: {} };
  lines.forEach((l, i) => {
    const units = Number(l[stock]), way = coming < 0 ? 0 : Number(l[coming] || 0);
    if (!l[item] || l[stock] === "" || ![units, way].every((n) => Number.isInteger(n) && n >= 0))
      throw new Error(`Row ${i + 2} is not correct. Stock must be a whole number, 0 or more.`);
    result.stock[l[item]] = units;
    if (way) result.on_order[l[item]] = way;
  });
  return result;
}

export default function DemandOrders() {
  const stores = useApi("demand/options").data?.stores ?? ["CA_1"];
  const [store, setStore] = useState("CA_1");
  const [service, setService] = useState("95");
  const [stock, setStock] = useState(null); // { store, source, stock, on_order }
  const [onlyOrders, setOnlyOrders] = useState(true);
  const [fileError, setFileError] = useState(null);

  // Start with example stock whenever the store changes
  useEffect(() => {
    let newest = true;
    setFileError(null);
    call(`demand/example-stock?store=${store}`)
      .then((s) => newest && setStock({ store, source: "example", stock: s, on_order: {} }))
      .catch((e) => newest && setFileError(e));
    return () => { newest = false; };
  }, [store]);

  async function upload(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      const data = readStockFile(await file.text());
      await call("demand/orders", { store, service: Number(service), ...data }); // the API checks the products
      setStock({ store, source: file.name, ...data });
      setFileError(null);
    } catch (e) {
      setFileError(e);
    }
  }

  const ready = stock?.store === store;
  return (
    <Page title="Purchase orders" intro="See what to order today. A product is ordered when its stock, plus what is on the way, falls to the reorder point.">
      <div className="filters">
        <Select label="Store" value={store} onChange={setStore} options={stores.map((s) => [s, s])} />
        <Select label="Service level" value={service} onChange={setService} options={[["90", "90%"], ["95", "95% (lowest cost)"], ["99", "99%"]]} />
        <label className="button plain">Upload stock file<input type="file" accept=".csv,text/csv" onChange={upload} /></label>
        <button type="button" className="plain" disabled={!ready}
          onClick={() => download(`stock_${store}.csv`, [["item", "stock", "on_order"], ...Object.entries(stock.stock).map(([i, n]) => [i, n, stock.on_order[i] ?? 0])])}>
          Download stock template
        </button>
      </div>
      <Message error={fileError} loading={!ready && !fileError} />
      {ready && <OrderList {...{ store, service, stock, setStock, onlyOrders, setOnlyOrders }} />}
    </Page>
  );
}

// The number is saved when you leave the box or press Enter, so the row does not move while you type
const Units = ({ label, value, save }) => (
  <input key={value} type="number" min="0" aria-label={label} defaultValue={value}
    onBlur={(e) => e.target.value !== String(value) && save(e.target.value)}
    onKeyDown={(e) => e.key === "Enter" && e.target.blur()} />
);

function OrderList({ store, service, stock, setStock, onlyOrders, setOnlyOrders }) {
  const { data, error, loading } = useApi("demand/orders", { store, service: Number(service), stock: stock.stock, on_order: stock.on_order }, 250);
  if (!data) return <Message error={error} loading={loading} />;

  const orders = data.filter((l) => l.order_units > 0);
  const lines = [...(onlyOrders ? orders : data)].sort((a, b) => (a.days_left ?? 1e9) - (b.days_left ?? 1e9));
  const sum = (name) => orders.reduce((total, l) => total + l[name], 0);

  function change(kind, item, text) {
    const units = Math.min(1_000_000, Math.max(0, Math.round(Number(text) || 0)));
    setStock((s) => ({ ...s, source: s.source === "example" ? "example, changed by you" : s.source, [kind]: { ...s[kind], [item]: units } }));
  }

  return (
    <div className={loading ? "busy" : ""}>
      {stock.source.startsWith("example")
        ? <p className="message example"><b>This is example stock.</b> The data does not say how much stock the stores have. Type real numbers in the table or upload a stock file.</p>
        : <p className="message">Stock from your file: {stock.source}</p>}
      <Message error={error} />
      <Stats items={[
        { label: "Products to order", value: `${orders.length} of ${data.length}` },
        { label: "Units", value: count(sum("order_units")), note: `${count(sum("order_cases"))} cases` },
        { label: "Order value", value: money(sum("order_cost")), note: "A product costs 70% of its price (assumption)" },
      ]} />
      <div className="toolbar">
        <label className="check"><input type="checkbox" checked={onlyOrders} onChange={(e) => setOnlyOrders(e.target.checked)} />Show only products to order</label>
        <button type="button" disabled={!orders.length || loading} onClick={() => download(`purchase_orders_${store}.csv`, [
          ["store", "item", "category", "order_units", "cases", "units_per_case", "unit_cost", "order_cost", "delivery_days", "stock", "on_order", "reorder_point"],
          ...orders.map((l) => [store, l.item, l.category, l.order_units, l.order_cases, l.case_size, l.unit_cost.toFixed(2), l.order_cost.toFixed(2), l.delivery_days, l.stock, l.on_order, l.reorder_point])])}>
          Download purchase orders
        </button>
      </div>
      {lines.length === 0 ? <p className="message">Nothing to order today. Every product is above its reorder point.</p> : (
        <div className="scroll tall">
          <table>
            <thead><tr>{["Product", "Stock now", "On the way", "Reorder point", "Days left", "Order units", "Cases", "Cost"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.item}>
                  <th scope="row">{l.item}</th>
                  <td><Units label={`Stock of ${l.item}`} value={l.stock} save={(v) => change("stock", l.item, v)} /></td>
                  <td><Units label={`On the way for ${l.item}`} value={l.on_order} save={(v) => change("on_order", l.item, v)} /></td>
                  <td>{l.reorder_point}</td>
                  <td>{count(l.days_left, 1)}</td>
                  <td><b>{l.order_units || "–"}</b></td>
                  <td>{l.order_cases || "–"}</td>
                  <td>{l.order_units ? money(l.order_cost, 2) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
