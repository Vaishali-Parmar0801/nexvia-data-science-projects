const PROJECTS = [
  { code: "B4-DS-01", name: "DemandPulse", look: "demand",
    question: "How much should each store order, and when?",
    text: "One forecast for 10 Walmart stores that adds up on every level, turned into an order rule for each product.",
    label: "Days with an empty shelf", bars: [["Old rule", 2.96, "2.96%"], ["New rule", 0.67, "0.67%"]],
    pages: [["demand/forecast", "Demand forecast"], ["demand/scenario", "What-if scenarios"], ["demand/orders", "Purchase orders"]] },
  { code: "B4-DS-02", name: "CreditLens", look: "credit",
    question: "Can past payments show who will repay a loan?",
    text: "A credit scorecard with loan rules, a fairness check and clear reasons, for people the credit bureau knows little about.",
    label: "Default rate of people with a thin credit file, by warning signs", bars: [["0 signs", 7.0, "7.0%"], ["3-4 signs", 17.0, "17.0%"]],
    pages: [["credit/applicant", "Check an applicant"], ["credit/policy", "Policy what-if"], ["credit/fairness", "Fairness"]] },
];

export default function Home() {
  return (
    <main className="home">
      <h1>Two data science projects. Choose one to explore.</h1>
      <div className="halves">
        {PROJECTS.map((p) => {
          const top = Math.max(...p.bars.map((b) => b[1]));
          return (
            <article key={p.code} className={p.look}>
              <p className="code">{p.name} · {p.code}</p>
              <h2>{p.question}</h2>
              <p>{p.text}</p>
              <figure>
                <figcaption>{p.label}</figcaption>
                {p.bars.map(([name, value, text], i) => (
                  <div key={name}><span>{name}</span><i className={i ? "main" : ""} style={{ width: `${(value / top) * 60}%` }} /><b>{text}</b></div>
                ))}
              </figure>
              <div className="go">
                <a className="button" href={`#/${p.look}`}>Open {p.name}</a>
                {p.pages.map(([address, name]) => <a key={address} href={`#/${address}`}>{name}</a>)}
              </div>
            </article>
          );
        })}
      </div>
      <p className="note">The data is public, from Kaggle: Walmart M5 and Home Credit Default Risk. Costs, delivery times, loan limits and interest rates are example values.</p>
    </main>
  );
}
