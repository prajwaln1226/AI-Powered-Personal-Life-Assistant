import { api } from "../api/client.js";
import { useData } from "../context/AppContext.jsx";
import { Heatmap, RadarChart, SleepChart, CompletionBars, ProgressRing } from "../components/Charts.jsx";
import { BALANCE_AREAS, cat } from "../utils/categories.jsx";

export default function Progress() {
  const week = useData(() => api.getProgress("week"));
  const quarter = useData(() => api.getProgress("quarter"));
  const w = week.data;

  const balance = Object.fromEntries(BALANCE_AREAS.map((k) => {
    const c = w?.by_category?.find((x) => x.category === k);
    return [k, c && c.planned ? c.completed / c.planned : 0];
  }));
  const cats = [...(w?.by_category || [])].filter((c) => c.category !== "personal").sort((a, b) => b.completed / b.planned - a.completed / a.planned);

  const q = quarter.data?.daily || [];
  const firstHalf = q.slice(0, 42).filter((d) => d.completion_rate !== null);
  const secondHalf = q.slice(42).filter((d) => d.completion_rate !== null);
  const avg = (arr) => (arr.length ? arr.reduce((a, d) => a + d.completion_rate, 0) / arr.length : 0);
  const change = Math.round((avg(secondHalf) - avg(firstHalf)) * 100);

  return (
    <>
      <header className="page-head">
        <div><h1>Progress</h1><p>Consistency matters more than perfect days.</p></div>
      </header>
      <div style={{ display: "grid", gap: 20 }}>
        <section className="panel">
          <div className="row" style={{ gap: 40, justifyContent: "space-between" }}>
            <div className="row" style={{ gap: 16 }}>
              <ProgressRing value={w?.completion_rate || 0} size={84} label="Tasks completed this week" />
              <div className="stat"><b>{w ? Math.round(w.completion_rate * 100) : "–"}%</b><span>tasks completed this week</span></div>
            </div>
            <div className="stat"><b>{w?.streak_days ?? "–"} days</b><span>current streak (60%+ done)</span></div>
            <div className="stat"><b>{w?.avg_sleep_hours ?? "–"} h</b><span>average sleep</span></div>
            <div className="stat"><b style={{ color: change >= 0 ? "var(--safe)" : "var(--danger)" }}>{change >= 0 ? "+" : ""}{change} pts</b><span>vs. 6 weeks ago</span></div>
          </div>
        </section>

        <div className="grid-2">
          <section className="panel">
            <div className="panel-head"><h2>Last 12 weeks</h2><span className="muted">share of tasks done each day</span></div>
            <Heatmap daily={q} />
          </section>
          <section className="panel">
            <div className="panel-head"><h2>By life area</h2><span className="muted">this week</span></div>
            {cats.length ? cats.map((c) => (
              <div key={c.category} className="bar-row">
                <span style={{ fontWeight: 650 }}>{cat(c.category).label}</span>
                <div className="progress-bar" style={{ "--bar": cat(c.category).color }}><i style={{ width: `${(c.completed / c.planned) * 100}%` }} /></div>
                <span className="small muted num" style={{ textAlign: "right" }}>{c.completed}/{c.planned}</span>
              </div>
            )) : <p className="muted">Check in on a few tasks to see this.</p>}
          </section>
        </div>

        <div className="grid-3">
          <section className="panel"><div className="panel-head"><h2>Life balance</h2></div><RadarChart values={balance} /></section>
          <section className="panel"><div className="panel-head"><h2>Daily completion</h2></div><CompletionBars daily={w?.daily || []} /></section>
          <section className="panel"><div className="panel-head"><h2>Sleep</h2></div><SleepChart daily={w?.daily || []} /></section>
        </div>
      </div>
    </>
  );
}
