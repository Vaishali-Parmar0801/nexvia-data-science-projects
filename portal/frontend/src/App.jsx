import { useEffect, useState } from "react";
import Home from "./pages/Home.jsx";
import DemandOverview from "./pages/DemandOverview.jsx";
import DemandForecast from "./pages/DemandForecast.jsx";
import DemandScenario from "./pages/DemandScenario.jsx";
import DemandOrders from "./pages/DemandOrders.jsx";
import CreditGate from "./pages/CreditGate.jsx";
import CreditOverview from "./pages/CreditOverview.jsx";
import CreditApplicant from "./pages/CreditApplicant.jsx";
import CreditPolicy from "./pages/CreditPolicy.jsx";
import CreditFairness from "./pages/CreditFairness.jsx";
import CreditSecurity from "./pages/CreditSecurity.jsx";
import { Tabs } from "./ui.jsx";

// The two projects and their pages. The address after # says which page is open.
const PROJECTS = [
  { name: "DemandPulse", look: "demand", pages: [
    ["demand", "Overview", DemandOverview], ["demand/forecast", "Demand forecast", DemandForecast],
    ["demand/scenario", "What-if scenarios", DemandScenario], ["demand/orders", "Purchase orders", DemandOrders]] },
  { name: "CreditLens", look: "credit", secured: true, pages: [
    ["credit", "Overview", CreditOverview], ["credit/applicant", "Check an applicant", CreditApplicant],
    ["credit/policy", "Policy what-if", CreditPolicy], ["credit/fairness", "Fairness", CreditFairness],
    ["credit/security", "API security", CreditSecurity]] },
];

const readPath = () => window.location.hash.replace(/^#\/?/, "");

export default function App() {
  const [path, setPath] = useState(readPath);
  useEffect(() => {
    const change = () => {
      setPath(readPath());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  const project = PROJECTS.find((p) => p.pages.some(([address]) => address === path));
  const Open = project?.pages.find(([address]) => address === path)[2];

  return (
    <div className={project?.look}>
      <div className="top">
        <a className="brand" href="#/"><img src="/icon.svg" alt="" width="28" height="28" />Nexvia portal</a>
        <nav aria-label="Projects">
          {PROJECTS.map((p) => (
            <a key={p.name} className={p.look} href={`#/${p.pages[0][0]}`} aria-current={p === project ? "true" : undefined}>{p.name}</a>
          ))}
        </nav>
      </div>
      {!project ? <Home /> : (
        <Tabs.Provider value={project.pages.map(([address, name]) => ({ address, name, open: address === path }))}>
          {project.secured ? <CreditGate><Open /></CreditGate> : <Open />}
        </Tabs.Provider>
      )}
    </div>
  );
}
