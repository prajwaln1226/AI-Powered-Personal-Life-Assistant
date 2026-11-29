import { useEffect, useState } from "react";
import { cat } from "../utils/categories.jsx";
import { atTime, fmtRange, fmtTime, fmtRelative, minutesOfDay } from "../utils/time.js";

/**
 * The 24-hour day dial: today's schedule as coloured arcs around a clock face,
 * with the protected sleep window hatched and a hand showing the current time.
 * Midnight is at the top; the day runs clockwise.
 */
const SIZE = 400;
const C = SIZE / 2;
const R = 148;
const W = 26;

const angleOf = (min) => (min / 1440) * 360 - 90;
const point = (r, deg) => {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)];
};
function arcPath(r, startMin, endMin) {
  let span = endMin - startMin;
  if (span <= 0) span += 1440;
  const end = startMin + Math.min(span, 1439.9);
  const [x1, y1] = point(r, angleOf(startMin));
  const [x2, y2] = point(r, angleOf(end));
  const large = span > 720 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export default function DayDial({ items = [], sleepTime = "22:30", wakeTime = "06:30", onSelect, compact = false }) {
  const now = useNow();
  const nowMin = minutesOfDay(now);
  const sleepStart = minutesOfDay(atTime(now, sleepTime));
  const wakeEnd = minutesOfDay(atTime(now, wakeTime));
  const next = items.find((s) => s.status === "pending" && new Date(s.end_time) > now);
  const current = items.find((s) => new Date(s.start_time) <= now && new Date(s.end_time) > now);
  const [hx, hy] = point(R + 18, angleOf(nowMin));

  return (
    <svg className="dial" viewBox={`-34 -30 ${SIZE + 68} ${SIZE + 60}`} role="img"
      aria-label={`Today's plan as a 24-hour dial. ${items.length} activities.`}>
      <defs>
        <pattern id="sleep-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" fill="color-mix(in srgb, var(--c-sleep) 22%, var(--surface))" />
          <line x1="0" y1="0" x2="0" y2="7" stroke="var(--c-sleep)" strokeWidth="3" />
        </pattern>
      </defs>

      {/* hour ticks and labels */}
      {Array.from({ length: 24 }, (_, h) => {
        const [x1, y1] = point(R + W / 2 + 6, angleOf(h * 60));
        const [x2, y2] = point(R + W / 2 + (h % 6 === 0 ? 16 : 11), angleOf(h * 60));
        return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink-3)" strokeWidth={h % 6 === 0 ? 2 : 1} opacity={h % 6 === 0 ? 0.9 : 0.45} />;
      })}
      {[0, 6, 12, 18].map((h) => {
        const [x, y] = point(R + W / 2 + 42, angleOf(h * 60));
        const label = h === 0 ? "12 AM" : h === 12 ? "12 PM" : h < 12 ? `${h} AM` : `${h - 12} PM`;
        return <text key={h} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="var(--ink-3)">{label}</text>;
      })}

      {/* track */}
      <circle cx={C} cy={C} r={R} fill="none" stroke="var(--surface-2)" strokeWidth={W} />

      {/* protected sleep window */}
      <path d={arcPath(R, sleepStart, wakeEnd)} fill="none" stroke="url(#sleep-hatch)" strokeWidth={W}>
        <title>{`Protected sleep, ${fmtTime(atTime(now, sleepTime))} to ${fmtTime(atTime(now, wakeTime))}`}</title>
      </path>

      {/* activities */}
      {items.map((s) => {
        const a = minutesOfDay(new Date(s.start_time));
        const b = minutesOfDay(new Date(s.end_time));
        const c = cat(s.category);
        const opacity = s.status === "completed" ? 1 : s.status === "skipped" ? 0.28 : s.status === "partial" ? 0.75 : 0.55;
        return (
          <path key={s.id} className="arc" d={arcPath(R, a, Math.max(b, a + 6))} fill="none" stroke={c.color}
            strokeWidth={W} opacity={opacity} tabIndex={0} role="button"
            aria-label={`${s.title}, ${fmtRange(s.start_time, s.end_time)}, ${s.status}`}
            onClick={() => onSelect?.(s)} onKeyDown={(e) => e.key === "Enter" && onSelect?.(s)}>
            <title>{`${s.title} · ${fmtRange(s.start_time, s.end_time)}`}</title>
          </path>
        );
      })}

      {/* day elapsed */}
      <circle cx={C} cy={C} r={R - W / 2 - 10} fill="none" stroke="var(--line)" strokeWidth="3" />
      <path d={arcPath(R - W / 2 - 10, 0, Math.max(nowMin, 1))} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />

      {/* now hand */}
      <line x1={C} y1={C} x2={hx} y2={hy} stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
      <circle cx={hx} cy={hy} r="6" fill="var(--ink)" />
      <circle cx={C} cy={C} r="5" fill="var(--ink)" />

      {/* centre */}
      <circle cx={C} cy={C} r={R - W / 2 - 20} fill="var(--surface)" opacity="0.92" />
      <text x={C} y={C - (compact ? 6 : 18)} textAnchor="middle" fontSize={compact ? 30 : 40} fontWeight="800" fill="var(--ink)" className="num">
        {now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
      </text>
      {!compact && (
        <>
          <text x={C} y={C + 16} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink-3)">
            {current ? "Now" : next ? "Next" : "All done for today"}
          </text>
          <text x={C} y={C + 38} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--ink)">
            {(current || next)?.title?.slice(0, 24) || "Rest well"}
          </text>
          {next && !current && (
            <text x={C} y={C + 58} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--primary)">
              {fmtRelative(new Date(next.start_time), now)}
            </text>
          )}
        </>
      )}
    </svg>
  );
}
