import { useMemo, useState } from "react";
import { FiArrowUpRight, FiZap, FiMoon, FiTarget } from "react-icons/fi";
import { api } from "../api/client.js";
import { useApp, useData } from "../context/AppContext.jsx";
import DayDial, { useNow } from "../components/DayDial.jsx";
import Timeline from "../components/Timeline.jsx";
import CoachChat from "../components/CoachChat.jsx";
import { RadarChart, CompletionBars, SleepChart } from "../components/Charts.jsx";
import { BALANCE_AREAS, cat, CategoryDot } from "../utils/categories.jsx";
import { fmtDate, fmtRange, fmtRelative, greeting } from "../utils/time.js";

export default function Dashboard() {
  const { user, profile } = useApp();
  const now = useNow();
  const today = useData(() => api.getToday());
  const week = useData(() => api.getProgress("week"));
  const [selected, setSelected] = useState(null);

  const items = today.data || [];
  const next = items.find((s) => s.status === "pending" && new Date(s.end_time) > now && s.source !== "user");
  const nextIsNow = next && new Date(next.start_time) <= now;
  const doneToday = items.filter((s) => s.status === "completed" && s.source !== "user").length;
  const plannedToday = items.filter((s) => s.source !== "user").length;

  const balance = useMemo(() => {
    const out = {};
    for (const k of BALANCE_AREAS) {
      const c = week.data?.by_category?.find((x) => x.category === k);
      out[k] = c && c.planned ? c.completed / c.planned : 0;
    }
    return out;
  }, [week.data]);

  const weakest = BALANCE_AREAS.filter((k) => week.data?.by_category?.some((c) => c.category === k))
    .sort((a, b) => balance[a] - balance[b])[0];

  const pickFromDial = (s) => {
    setSelected(s);
    document.getElementById(`item-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="dash">
      <div className="dash-main">
        <section className="panel today-hero" aria-label="Today">
          <div>
            {today.loading && !today.data ? <div className="skeleton" style={{ aspectRatio: 1 }} /> : (
              <DayDial items={items} sleepTime={profile?.sleep_time} wakeTime={profile?.wake_time} onSelect={pickFromDial} />
            )}
          </div>
          <div className="today-copy">
            <h1>{greeting(now)}, {user?.name?.split(" ")[0]}</h1>
            <p className="date">{fmtDate(now)}</p>
            <div className="now-card">
              {next ? (
                <>
                  <span className="label">{nextIsNow ? "Happening now" : `Up next, ${fmtRelative(new Date(next.start_time), now)}`}</span>
                  <h3 style={{ display: "flex", alignItems: "center", gap: 10 }}><CategoryDot category={next.category} size={12} /> {next.title}</h3>
                  <span className="muted small">{fmtRange(next.start_time, next.end_time)}</span>
                  {next.explanation && <p className="small" style={{ color: "var(--ink-2)" }}>{next.explanation}</p>}
                </>
              ) : (
                <>
                  <span className="label">Today</span>
                  <h3>{plannedToday ? "Everything for today is wrapped up" : "Nothing planned yet"}</h3>
                  <span className="muted small">{plannedToday ? "Wind down and protect your sleep." : "Ask the coach to plan your day."}</span>
                </>
              )}
            </div>
            <div className="row" style={{ marginTop: 18, gap: 28 }}>
              <div className="stat"><b>{doneToday}/{plannedToday}</b><span>done today</span></div>
              <div className="stat"><b>{week.data ? Math.round(week.data.completion_rate * 100) : "–"}%</b><span>this week</span></div>
              <div className="stat"><b>{week.data?.streak_days ?? "–"}</b><span>day streak</span></div>
            </div>
            <div className="legend" aria-label="Colour key">
              {BALANCE_AREAS.map((k) => <span key={k}><CategoryDot category={k} /> {cat(k).label}</span>)}
              <span><i style={{ width: 14, height: 8, display: "inline-block", borderRadius: 3, background: "repeating-linear-gradient(45deg, var(--c-sleep) 0 2px, transparent 2px 4px)" }} /> Protected sleep</span>
            </div>
          </div>
        </section>

        <section className="panel" aria-label="Today's schedule">
          <div className="panel-head">
            <h2>Today's schedule</h2>
            <a className="btn btn-ghost btn-sm" href="#planner">Open planner <FiArrowUpRight aria-hidden="true" /></a>
          </div>
          <Timeline items={items} highlightId={selected?.id} />
        </section>

        <div className="grid-3">
          <section className="panel" aria-label="Life balance">
            <div className="panel-head"><h2>Life balance</h2><span className="muted">this week</span></div>
            <RadarChart values={balance} />
            {weakest && (
              <p className="small" style={{ marginTop: 8, color: "var(--ink-2)" }}>
                <FiTarget aria-hidden="true" style={{ verticalAlign: -2, color: cat(weakest).color }} /> {cat(weakest).label} needs the most attention this week.
              </p>
            )}
          </section>
          <section className="panel" aria-label="Consistency">
            <div className="panel-head"><h2>Consistency</h2><span className="muted">last 7 days</span></div>
            <CompletionBars daily={week.data?.daily || []} />
            <p className="small" style={{ marginTop: 8, color: "var(--ink-2)" }}>
              <FiZap aria-hidden="true" style={{ verticalAlign: -2, color: "var(--warn)" }} /> Don't miss twice: one skipped day is fine.
            </p>
          </section>
          <section className="panel" aria-label="Sleep">
            <div className="panel-head"><h2>Sleep</h2><span className="muted">avg {week.data?.avg_sleep_hours ?? "–"} h</span></div>
            <SleepChart daily={week.data?.daily || []} />
            <p className="small" style={{ marginTop: 8, color: "var(--ink-2)" }}>
              <FiMoon aria-hidden="true" style={{ verticalAlign: -2, color: "var(--c-sleep)" }} /> Your plans never cut into your sleep window.
            </p>
          </section>
        </div>
      </div>

      <aside className="dash-side">
        <section className="panel" style={{ height: 560, display: "flex", flexDirection: "column" }} aria-label="Coach">
          <div className="panel-head">
            <h2>Coach</h2>
            <a className="btn btn-ghost btn-sm" href="#coach">Full chat <FiArrowUpRight aria-hidden="true" /></a>
          </div>
          <div style={{ flex: 1, minHeight: 0 }}><CoachChat compact /></div>
        </section>
      </aside>
    </div>
  );
}
