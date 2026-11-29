import { useMemo, useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { api } from "../api/client.js";
import { useData } from "../context/AppContext.jsx";
import Timeline from "../components/Timeline.jsx";
import { useNow } from "../components/DayDial.jsx";
import { cat } from "../utils/categories.jsx";
import { addDays, dateKey, fmtDate, fmtRange, isSameDay, minutesOfDay, startOfWeek, DAY_SHORT } from "../utils/time.js";

const DAY_START = 6 * 60;
const DAY_END = 24 * 60;
const PX_PER_MIN = 0.9;

function WeekGrid({ items, weekStart, onPick }) {
  const now = useNow();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const height = (DAY_END - DAY_START) * PX_PER_MIN;
  const y = (date) => (minutesOfDay(date) - DAY_START) * PX_PER_MIN;
  return (
    <div style={{ overflowX: "auto" }}>
      <div className="week week-scroll">
        <div />
        {days.map((d, i) => (
          <div key={i} className={`week-head ${isSameDay(d, now) ? "is-today" : ""}`}>{DAY_SHORT[i]} {d.getDate()}</div>
        ))}
        <div className="week-hours" style={{ height }}>
          {Array.from({ length: 10 }, (_, i) => DAY_START + i * 120).map((m) => (
            <span key={m} style={{ top: (m - DAY_START) * PX_PER_MIN }}>{new Date(2000, 0, 1, m / 60).toLocaleTimeString([], { hour: "numeric" })}</span>
          ))}
        </div>
        {days.map((d) => (
          <div key={dateKey(d)} className={`week-col ${isSameDay(d, now) ? "is-today" : ""}`} style={{ height }}>
            {Array.from({ length: 9 }, (_, i) => DAY_START + (i + 1) * 120).map((m) => (
              <div key={m} className="week-line" style={{ top: (m - DAY_START) * PX_PER_MIN }} />
            ))}
            {items.filter((s) => isSameDay(new Date(s.start_time), d)).map((s) => {
              const start = new Date(s.start_time);
              const end = new Date(s.end_time);
              const top = Math.max(0, y(start));
              const h = Math.max(18, (end - start) / 60000 * PX_PER_MIN - 2);
              return (
                <button key={s.id} className={`block ${s.status}`} style={{ top, height: h, "--c": cat(s.category).color }}
                  onClick={() => onPick(d)} title={`${s.title}, ${fmtRange(s.start_time, s.end_time)}`}>
                  <b>{s.title}</b>{h > 34 && <div className="muted">{fmtRange(s.start_time, s.end_time)}</div>}
                </button>
              );
            })}
            {isSameDay(d, now) && minutesOfDay(now) >= DAY_START && <div className="now-line" style={{ top: y(now) }} aria-label="Current time" />}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Planner() {
  const [view, setView] = useState("day");
  const [weekOffset, setWeekOffset] = useState(0);
  const [day, setDay] = useState(() => new Date());
  const weekStart = useMemo(() => addDays(startOfWeek(new Date()), weekOffset * 7), [weekOffset]);
  const viewWeek = view === "day" ? startOfWeek(day) : weekStart;
  const week = useData(() => api.getWeek(dateKey(viewWeek)), [dateKey(viewWeek)]);

  const dayItems = (week.data || []).filter((s) => isSameDay(new Date(s.start_time), day));
  const shiftDay = (n) => setDay((d) => addDays(d, n));

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Planner</h1>
          <p>{view === "day" ? fmtDate(day) : `Week of ${fmtDate(weekStart, { day: "numeric", month: "long" })}`}</p>
        </div>
        <div className="row">
          <div className="row" style={{ gap: 6 }}>
            <button className="icon-btn" aria-label="Previous" onClick={() => (view === "day" ? shiftDay(-1) : setWeekOffset((w) => w - 1))}><FiChevronLeft /></button>
            <button className="btn btn-sm" onClick={() => { setDay(new Date()); setWeekOffset(0); }}>Today</button>
            <button className="icon-btn" aria-label="Next" onClick={() => (view === "day" ? shiftDay(1) : setWeekOffset((w) => w + 1))}><FiChevronRight /></button>
          </div>
          <div className="tabs" role="tablist" aria-label="View">
            <button role="tab" aria-selected={view === "day"} onClick={() => setView("day")}>Day</button>
            <button role="tab" aria-selected={view === "week"} onClick={() => setView("week")}>Week</button>
          </div>
        </div>
      </header>
      <section className="panel">
        {week.loading && !week.data ? <div className="skeleton" /> : view === "day" ? (
          <Timeline items={dayItems} emptyText="Nothing planned for this day. Ask the coach or plan a goal." />
        ) : (
          <WeekGrid items={week.data || []} weekStart={weekStart} onPick={(d) => { setDay(d); setView("day"); }} />
        )}
      </section>
    </>
  );
}
