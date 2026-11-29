import { BALANCE_AREAS, cat } from "../utils/categories.jsx";
import { DAY_SHORT } from "../utils/time.js";

/** Life-balance radar: completion rate (0–1) per life area. */
export function RadarChart({ values = {}, size = 260 }) {
  const c = size / 2;
  const r = size / 2 - 40;
  const n = BALANCE_AREAS.length;
  const pt = (i, v) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v];
  };
  const poly = BALANCE_AREAS.map((k, i) => pt(i, Math.max(0.04, values[k] ?? 0)).join(",")).join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${size} ${size}`} role="img"
      aria-label={`Life balance: ${BALANCE_AREAS.map((k) => `${cat(k).label} ${Math.round((values[k] ?? 0) * 100)}%`).join(", ")}`}>
      {[0.25, 0.5, 0.75, 1].map((lvl) => (
        <polygon key={lvl} points={BALANCE_AREAS.map((_, i) => pt(i, lvl).join(",")).join(" ")} fill="none" stroke="var(--line)" />
      ))}
      {BALANCE_AREAS.map((k, i) => {
        const [x, y] = pt(i, 1);
        const [lx, ly] = pt(i, 1.2);
        return (
          <g key={k}>
            <line x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" />
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" style={{ fill: cat(k).color, fontWeight: 700, fontSize: 11.5 }}>
              {cat(k).label}
            </text>
          </g>
        );
      })}
      <polygon points={poly} fill="color-mix(in srgb, var(--primary) 20%, transparent)" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" />
      {BALANCE_AREAS.map((k, i) => {
        const [x, y] = pt(i, Math.max(0.04, values[k] ?? 0));
        return <circle key={k} cx={x} cy={y} r="4" fill={cat(k).color} stroke="var(--surface)" strokeWidth="1.5" />;
      })}
    </svg>
  );
}

/** Daily completion bars for the last 7 days, with a dashed 70% target line. */
export function CompletionBars({ daily = [], height = 150 }) {
  const w = 300;
  const plotW = w - 34; // room on the right for the target label
  const bw = 24;
  const gap = (plotW - bw * daily.length) / Math.max(daily.length, 1);
  const chartH = height - 26;
  const targetY = chartH * 0.3;
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${height}`} role="img"
      aria-label={`Daily completion: ${daily.map((d) => `${d.date} ${d.completion_rate === null ? "no data" : Math.round(d.completion_rate * 100) + "%"}`).join(", ")}`}>
      {daily.map((d, i) => {
        const v = d.completion_rate ?? 0;
        const h = Math.max(3, v * chartH);
        const x = gap / 2 + i * (bw + gap);
        const day = DAY_SHORT[(new Date(`${d.date}T00:00:00`).getDay() + 6) % 7];
        const isToday = i === daily.length - 1;
        return (
          <g key={d.date}>
            <rect x={x} y={chartH - h} width={bw} height={h} rx="6"
              fill={d.completion_rate === null ? "var(--surface-2)" : v >= 0.7 ? "var(--primary)" : "color-mix(in srgb, var(--primary) 45%, var(--surface))"}>
              <title>{`${day}: ${d.completion_rate === null ? "no data yet" : Math.round(v * 100) + "% done"}`}</title>
            </rect>
            <text x={x + bw / 2} y={height - 6} textAnchor="middle" style={{ fontWeight: isToday ? 800 : 500, fill: isToday ? "var(--ink)" : undefined }}>{day}</text>
          </g>
        );
      })}
      <line x1="0" x2={plotW} y1={targetY} y2={targetY} stroke="var(--ink-3)" strokeDasharray="4 4" />
      <text x={w} y={targetY + 4} textAnchor="end" style={{ fontWeight: 700 }}>70%</text>
    </svg>
  );
}

/** Sleep hours line with the healthy 7–9 h band. */
export function SleepChart({ daily = [], height = 150 }) {
  const w = 300;
  const pts = daily.filter((d) => d.sleep_hours !== null);
  const min = 5;
  const max = 9.5;
  const chartH = height - 26;
  const y = (h) => chartH - ((h - min) / (max - min)) * chartH;
  const x = (i) => 10 + (i * (w - 20)) / Math.max(daily.length - 1, 1);
  const line = daily
    .map((d, i) => (d.sleep_hours === null ? null : `${x(i)},${y(d.sleep_hours)}`))
    .filter(Boolean)
    .join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${height}`} role="img"
      aria-label={`Sleep hours: ${pts.map((d) => `${d.date} ${d.sleep_hours} hours`).join(", ")}`}>
      <rect x="0" y={y(9)} width={w} height={y(7) - y(9)} fill="var(--safe-soft)" rx="6" />
      <text x={w - 4} y={y(9) + 13} textAnchor="end" style={{ fill: "var(--safe)", fontWeight: 700 }}>7–9 h</text>
      <polyline points={line} fill="none" stroke="var(--c-sleep)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {daily.map((d, i) => d.sleep_hours !== null && (
        <circle key={d.date} cx={x(i)} cy={y(d.sleep_hours)} r="4" fill={d.sleep_hours >= 7 ? "var(--c-sleep)" : "var(--danger)"} stroke="var(--surface)" strokeWidth="1.5">
          <title>{`${d.date}: ${d.sleep_hours} h`}</title>
        </circle>
      ))}
      {daily.map((d, i) => (
        <text key={`l${d.date}`} x={x(i)} y={height - 6} textAnchor="middle">
          {DAY_SHORT[(new Date(`${d.date}T00:00:00`).getDay() + 6) % 7].slice(0, 1)}
        </text>
      ))}
    </svg>
  );
}

/** 12-week consistency heatmap (one square per day, Monday at the top). */
export function Heatmap({ daily = [] }) {
  const firstWeekday = daily.length ? (new Date(`${daily[0].date}T00:00:00`).getDay() + 6) % 7 : 0;
  const cells = [...Array(firstWeekday).fill(null), ...daily];
  const color = (v) => {
    if (v === null || v === undefined) return "var(--surface-2)";
    const pct = Math.round(18 + v * 82);
    return `color-mix(in srgb, var(--c-health) ${pct}%, var(--surface-2))`;
  };
  return (
    <div>
      <div className="heatmap" role="img" aria-label="Daily consistency over the last 12 weeks">
        {cells.map((d, i) => (
          <i key={i} style={{ background: d ? color(d.completion_rate) : "transparent" }}
            title={d ? `${d.date}: ${d.completion_rate === null ? "no data" : Math.round(d.completion_rate * 100) + "% done"}` : ""} />
        ))}
      </div>
      <div className="heat-legend">
        Less {[0, 0.35, 0.65, 1].map((v) => <i key={v} style={{ background: color(v) }} />)} More
      </div>
    </div>
  );
}

export function ProgressRing({ value = 0, size = 64, stroke = 7, color = "var(--primary)", label }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label || `${Math.round(value * 100)}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${circ * value} ${circ}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size / 4.2} fontWeight="800" fill="var(--ink)">
        {Math.round(value * 100)}%
      </text>
    </svg>
  );
}
