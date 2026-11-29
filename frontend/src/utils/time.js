// Date helpers. All API date-times are ISO 8601 with timezone offset (section 8.1).

const pad = (n) => String(n).padStart(2, "0");

/** Date -> "2026-12-01T17:00:00+05:30" in the browser's local timezone. */
export function toLocalISO(date) {
  const off = -date.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:00` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/** Date -> "YYYY-MM-DD" (local). */
export function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** Monday of the week containing `date`. */
export function startOfWeek(date) {
  const d = startOfDay(date);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  return addDays(d, -day);
}

/** "HH:MM" on a given day -> Date */
export function atTime(day, hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function isSameDay(a, b) {
  return dateKey(a) === dateKey(b);
}

export function minutesOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

export function fmtTime(isoOrDate) {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function fmtHHMM(hhmm) {
  return fmtTime(atTime(new Date(), hhmm));
}

export function fmtRange(startIso, endIso) {
  return `${fmtTime(startIso)} – ${fmtTime(endIso)}`;
}

export function fmtDate(isoOrDate, opts = { weekday: "long", day: "numeric", month: "long" }) {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return d.toLocaleDateString([], opts);
}

export function durationMin(startIso, endIso) {
  return Math.round((new Date(endIso) - new Date(startIso)) / 60000);
}

export function fmtDuration(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function fmtRelative(targetDate, now = new Date()) {
  const diff = Math.round((targetDate - now) / 60000);
  if (diff <= 0) return "now";
  if (diff < 60) return `in ${diff} min`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m ? `in ${h} h ${m} min` : `in ${h} h`;
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
