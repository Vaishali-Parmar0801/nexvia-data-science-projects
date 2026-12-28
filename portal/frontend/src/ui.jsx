// Small building blocks that many pages use
import { createContext, useContext, useId } from "react";

// The pages of the open project, shown as tabs under the title
export const Tabs = createContext([]);

export function Page({ title, intro, children }) {
  return (
    <>
      <header className="band">
        <div>
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
          <nav aria-label="Pages">
            {useContext(Tabs).map((t) => <a key={t.address} href={`#/${t.address}`} aria-current={t.open ? "page" : undefined}>{t.name}</a>)}
          </nav>
        </div>
      </header>
      <main className="content">{children}</main>
    </>
  );
}

export function Panel({ title, note, children, className = "" }) {
  return (
    <section className={`panel ${className}`}>
      {title && <h2>{title}</h2>}
      {note && <p className="note">{note}</p>}
      {children}
    </section>
  );
}

export function Stats({ items }) {
  return (
    <dl className="stats">
      {items.map(({ label, value, note }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          {note && <span>{note}</span>}
        </div>
      ))}
    </dl>
  );
}

export function Select({ label, value, onChange, options }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) =>
          o.group ? (
            <optgroup key={o.group} label={o.group}>
              {o.options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
            </optgroup>
          ) : (
            <option key={o[0]} value={o[0]}>{o[1]}</option>
          ),
        )}
      </select>
    </label>
  );
}

export function Slider({ label, value, onChange, min, max, step = 1, show }) {
  const id = useId();
  return (
    <div className="field">
      <div className="slider-label">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{show ? show(value) : value}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Message({ error, loading }) {
  if (error) return <p className="message error" role="alert">{error.message}</p>;
  if (loading) return <p className="message" role="status">Loading…</p>;
  return null;
}

// Every chart has its numbers in a table too
export function Numbers({ head, rows, open = false, label = "See the numbers" }) {
  const table = (
    <div className="scroll">
      <table>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>{row.map((cell, j) => (j ? <td key={j}>{cell}</td> : <th key={j} scope="row">{cell}</th>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return open ? table : <details><summary>{label}</summary>{table}</details>;
}

const ICONS = { Approve: "✓", Review: "?", Decline: "✕" };
export const Decision = ({ value, large }) => (
  <span className={`decision ${value.toLowerCase()} ${large ? "large" : ""}`}><i aria-hidden="true">{ICONS[value]}</i>{value}</span>
);
