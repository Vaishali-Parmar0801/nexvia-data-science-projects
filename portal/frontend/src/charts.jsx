// Simple charts, drawn with SVG and HTML. No chart library is needed.
import { useEffect, useRef, useState } from "react";

export const COLORS = { ink: "#13233a", grey: "#a3a9b0", blue: "#257de0", orange: "#f47230", teal: "#00b894" };

export function Legend({ items }) {
  return (
    <ul className="legend">
      {items.map((i) => (
        <li key={i.name}><i className={i.dash ? "dash" : ""} style={{ "--c": i.color }} />{i.name}</li>
      ))}
    </ul>
  );
}

// Round steps for the axis: 1, 2 or 5 times a power of ten
function ticks(low, high, wanted = 4) {
  const rough = (high - low) / wanted || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough);
  const list = [];
  for (let t = Math.floor(low / step) * step; t < high + step; t += step) list.push(Number(t.toPrecision(12)));
  return list;
}

// series: [{ name, color, values, dash }], labels: text for every point
export function LineChart({ series, labels, format, fromZero = true, title }) {
  const box = useRef(null);
  const [width, setWidth] = useState(700);
  const [active, setActive] = useState(null);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry.contentRect.width)));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const height = 270, left = 52, right = 14, top = 12, bottom = 28;
  const all = series.flatMap((s) => s.values);
  const steps = ticks(fromZero ? 0 : Math.min(...all), Math.max(...all));
  const [low, high] = [steps[0], steps.at(-1)];
  const last = labels.length - 1;
  const x = (i) => left + (i / last) * (width - left - right);
  const y = (v) => top + (1 - (v - low) / (high - low)) * (height - top - bottom);
  const every = Math.ceil(labels.length / Math.max(2, Math.floor((width - left) / 95)));

  function move(event) {
    const area = box.current.getBoundingClientRect();
    const i = Math.round(((event.clientX - area.left - left) / (width - left - right)) * last);
    setActive(Math.min(last, Math.max(0, i)));
  }
  function keys(event) {
    const change = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!change) return;
    event.preventDefault();
    setActive((a) => Math.min(last, Math.max(0, (a ?? 0) + change)));
  }

  return (
    <div className="chart">
      {series.length > 1 && <Legend items={series} />}
      <div className="plot" ref={box} onPointerMove={move} onPointerLeave={() => setActive(null)}>
        <svg width={width} height={height} role="img" aria-label={`${title}. Use the left and right arrow keys to read the values.`}
          tabIndex={0} onKeyDown={keys} onBlur={() => setActive(null)}>
          {steps.map((t) => (
            <g key={t}>
              <line x1={left} x2={width - right} y1={y(t)} y2={y(t)} className="grid" />
              <text x={left - 8} y={y(t) + 4} textAnchor="end">{format(t)}</text>
            </g>
          ))}
          {labels.map((text, i) => i % every === 0 && (
            <text key={i} x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : x(i) > width - 40 ? "end" : "middle"}>{text}</text>
          ))}
          {active !== null && <line x1={x(active)} x2={x(active)} y1={top} y2={height - bottom} className="cross" />}
          {series.map((s) => (
            <path key={s.name} d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("")}
              fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? "5 4" : undefined} />
          ))}
          {active !== null && series.map((s) => (
            <circle key={s.name} cx={x(active)} cy={y(s.values[active])} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />
          ))}
        </svg>
        {active !== null && (
          <div className="tip" role="status" style={x(active) > width / 2 ? { right: width - x(active) + 12 } : { left: x(active) + 12 }}>
            <b>{labels[active]}</b>
            {series.map((s) => <span key={s.name}><i style={{ "--c": s.color }} />{s.name}<em>{format(s.values[active])}</em></span>)}
          </div>
        )}
      </div>
    </div>
  );
}

// One bar per row. rows: [{ name, value, color, text }]
export function Bars({ rows, max }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 0);
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.name} title={`${r.name}: ${r.text}`}>
          <span>{r.name}</span>
          <div><i style={{ width: `${top ? (r.value / top) * 100 : 0}%`, background: r.color || COLORS.blue }} /><b>{r.text}</b></div>
        </li>
      ))}
    </ul>
  );
}

// Two or more bars for every group. groups: [{ name, values: [..] }], series: [{ name, color }]
export function GroupedBars({ groups, series, format, max }) {
  const top = max ?? Math.max(...groups.flatMap((g) => g.values));
  return (
    <div className="chart">
      <Legend items={series} />
      <ul className="bars grouped">
        {groups.map((g) => (
          <li key={g.name}>
            <span>{g.name}</span>
            <div className="group">
              {g.values.map((v, i) => (
                <div key={series[i].name} title={`${g.name}, ${series[i].name}: ${format(v)}`}>
                  <i style={{ width: `${(v / top) * 100}%`, background: series[i].color }} /><b>{format(v)}</b>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Parts of a total. rows: [{ name, parts: [..], text }], parts: [{ name, color, dark }]
export function StackedBars({ rows, parts, format }) {
  const top = Math.max(...rows.map((r) => r.parts.reduce((a, b) => a + b, 0)));
  return (
    <div className="chart">
      <Legend items={parts} />
      <ul className="bars stacked">
        {rows.map((r) => (
          <li key={r.name}>
            <span>{r.name}</span>
            <div>
              {r.parts.map((v, i) => (
                <i key={parts[i].name} title={`${parts[i].name}: ${format(v)}`} style={{ width: `${(v / top) * 100}%`, background: parts[i].color, color: parts[i].text }}>
                  <small>{format(v)}</small>
                </i>
              ))}
              <b>{r.text}</b>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Bars that go left (lower risk) or right (higher risk). rows: [{ name, value }]
export function PushBars({ rows }) {
  const top = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
  return (
    <div className="chart">
      <Legend items={[{ name: "Lowers the risk", color: COLORS.blue }, { name: "Raises the risk", color: COLORS.orange }]} />
      <ul className="bars push">
        {rows.map((r) => (
          <li key={r.name} title={`${r.name}: ${r.value > 0 ? "raises" : "lowers"} the risk (${r.value.toFixed(2)})`}>
            <span>{r.name}</span>
            <div><i style={{ width: `${(Math.abs(r.value) / top) * 50}%`, [r.value > 0 ? "left" : "right"]: "50%", background: r.value > 0 ? COLORS.orange : COLORS.blue }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
