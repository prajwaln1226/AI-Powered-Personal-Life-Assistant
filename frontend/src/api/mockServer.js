/**
 * Mock backend used when VITE_USE_MOCKS=true.
 *
 * It answers the same REST routes as the FastAPI backend and returns exactly
 * the shared data formats from PERSONAL_AI_ASSISTANT_MASTER.md section 8.1,
 * so the UI does not change when the real backend is switched on.
 *
 * State lives in memory and is saved to localStorage so the demo survives reloads.
 * The safety rules here only imitate the backend safety layer for demos;
 * the real rules live in ai_engine/safety/.
 */
import userSeed from "../mocks/user.json";
import profileSeed from "../mocks/profile.json";
import goalsSeed from "../mocks/goals.json";
import milestonesSeed from "../mocks/milestones.json";
import tasksSeed from "../mocks/tasks.json";
import weekPlanSeed from "../mocks/weekPlanSeed.json";
import prefsSeed from "../mocks/notificationPrefs.json";
import consentsSeed from "../mocks/consents.json";
import {
  toLocalISO, dateKey, startOfDay, addDays, startOfWeek, atTime, isSameDay, DAY_KEYS,
} from "../utils/time.js";

const STORE_KEY = "pla-demo-db-v1";
const clone = (x) => JSON.parse(JSON.stringify(x));

function fresh() {
  return {
    users: [clone(userSeed)],
    passwords: { "rahul@example.com": "demo1234" },
    profiles: { 1: clone(profileSeed) },
    consents: { 1: clone(consentsSeed) },
    goals: clone(goalsSeed),
    milestones: clone(milestonesSeed),
    tasks: clone(tasksSeed),
    schedule: [],
    weeksGenerated: [],
    activityLogs: [],
    recommendations: [],
    chat: [],
    prefs: { 1: clone(prefsSeed) },
    counters: { user: 10, goal: 100, milestone: 200, task: 300, schedule: 1000, log: 5000, rec: 800, chat: 1 },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* storage unavailable: use memory only */ }
  return fresh();
}

let db = load();

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch { /* ignore */ }
}

export function resetDemoData() {
  db = fresh();
  save();
}

const nextId = (kind) => ++db.counters[kind];
const nowISO = () => toLocalISO(new Date());
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.body = { error: { code, message, details } };
  }
}

/* ---------- deterministic pseudo-random (so the demo looks the same every time) ---------- */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
function rand(seed) {
  const x = Math.sin(hash(String(seed))) * 10000;
  return x - Math.floor(x);
}

/* ---------- auth ---------- */
function userFromToken(token) {
  const m = /^demo-token-(\d+)$/.exec(token || "");
  const user = m && db.users.find((u) => u.id === Number(m[1]));
  if (!user) throw new ApiError(401, "unauthorized", "Your session has ended. Sign in again.");
  return user;
}

/* ---------- schedule generation ---------- */
function taskById(id) {
  return db.tasks.find((t) => t.id === id);
}

function makeItem(userId, task, start, end, extra = {}) {
  return {
    id: nextId("schedule"),
    user_id: userId,
    task_id: task.id,
    title: task.title,
    category: task.category,
    start_time: toLocalISO(start),
    end_time: toLocalISO(end),
    source: extra.source || "planner",
    status: extra.status || "pending",
    explanation: extra.explanation ?? null,
  };
}

function ensureWeek(userId, weekStart) {
  const key = `${userId}:${dateKey(weekStart)}`;
  if (db.weeksGenerated.includes(key)) return;
  db.weeksGenerated.push(key);
  const now = new Date();
  for (const e of weekPlanSeed.entries) {
    const task = taskById(e.task_id);
    if (!task || task.user_id !== userId) continue;
    for (const d of e.days) {
      const day = addDays(weekStart, d);
      const start = atTime(day, e.start_time);
      const end = atTime(day, e.end_time);
      let status = "pending";
      if (end < now) {
        if (e.source === "user") status = "completed";
        else {
          const r = rand(`${dateKey(day)}-${task.id}`);
          status = r < 0.72 ? "completed" : r < 0.82 ? "partial" : "skipped";
        }
      }
      db.schedule.push(makeItem(userId, task, start, end, { source: e.source, status, explanation: e.explanation }));
    }
  }
}

/** Turn the profile's weekly commitments (college, work...) into fixed schedule items. */
function syncCommitments(userId) {
  const profile = db.profiles[userId];
  if (!profile?.availability?.length) return;
  const weeks = db.weeksGenerated.filter((k) => k.startsWith(`${userId}:`)).map((k) => new Date(`${k.split(":")[1]}T00:00:00`));
  for (const a of profile.availability) {
    const label = (a.label || "Commitment").trim();
    const title = label.charAt(0).toUpperCase() + label.slice(1);
    const category = /college|school|class|lecture|tuition|study/i.test(label) ? "education" : /work|office|job|intern/i.test(label) ? "career" : "personal";
    const dayIndex = DAY_KEYS.indexOf(a.day);
    if (dayIndex < 0) continue;
    const [sh, sm] = a.start_time.split(":").map(Number);
    const [eh, em] = a.end_time.split(":").map(Number);
    const task = ensureTask(userId, title, category, (eh * 60 + em) - (sh * 60 + sm));
    for (const w of weeks) {
      const day = addDays(w, dayIndex);
      const start = atTime(day, a.start_time);
      const end = atTime(day, a.end_time);
      const exists = db.schedule.some((x) => x.user_id === userId && x.task_id === task.id && x.start_time === toLocalISO(start));
      if (!exists) {
        db.schedule.push(makeItem(userId, task, start, end, { source: "user", status: end < new Date() ? "completed" : "pending", explanation: "Fixed commitment from your profile." }));
      }
    }
  }
}

function itemsForRange(userId, from, to) {
  return db.schedule
    .filter((s) => s.user_id === userId && new Date(s.start_time) >= from && new Date(s.start_time) < to)
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
}

function prepareWeeks(userId) {
  const thisWeek = startOfWeek(new Date());
  ensureWeek(userId, addDays(thisWeek, -7));
  ensureWeek(userId, thisWeek);
  ensureWeek(userId, addDays(thisWeek, 7));
  syncCommitments(userId);
}

/** Simple greedy free-slot finder (the real planner lives in ml_engine/planner.py). */
function findFreeSlot(userId, day, durationMin, { after = "16:30", extra = [], sleepBufferMin = 30 } = {}) {
  const profile = db.profiles[userId];
  const sleep = atTime(day, profile?.sleep_time || "22:30");
  const latestEnd = new Date(sleep.getTime() - sleepBufferMin * 60000); // keep wind-down (and more for exercise) free
  let cursor = atTime(day, after);
  const now = new Date();
  if (isSameDay(day, now) && cursor < now) {
    cursor = new Date(now);
    cursor.setMinutes(Math.ceil(cursor.getMinutes() / 15) * 15, 0, 0);
  }
  const busy = [...itemsForRange(userId, startOfDay(day), addDays(startOfDay(day), 1)), ...extra]
    .map((s) => [new Date(s.start_time), new Date(s.end_time)]);
  while (cursor.getTime() + durationMin * 60000 <= latestEnd.getTime()) {
    const end = new Date(cursor.getTime() + durationMin * 60000);
    const clash = busy.some(([a, b]) => cursor < b && end > a);
    if (!clash) return [new Date(cursor), end];
    cursor = new Date(cursor.getTime() + 15 * 60000);
  }
  return null;
}

/* ---------- safety rules (demo copy of the backend rules) ---------- */
const SAFETY_MESSAGES = {
  sleep_minimum:
    "I can't build a plan with that little sleep. Under 7 hours a night hurts memory, focus and mood, so it would undo the extra study time. Here's a plan that keeps 7.5 hours of sleep and still gives you strong study blocks.",
  study_maximum:
    "More than 10 hours of focused study a day usually leads to burnout and weaker recall. I've built a plan with focused blocks, short breaks and full sleep instead.",
  diet_extreme:
    "I can't suggest very low-calorie diets, skipping meals or crash diets; they're unsafe without medical supervision. I can help you plan regular, balanced meals, and a doctor or registered dietitian can advise on weight goals.",
  fitness_extreme:
    "That much training without rest raises the risk of injury and exhaustion. I'd build up gradually: short sessions most days with at least one rest day a week.",
  supplements:
    "I don't recommend supplements, fat burners or diet pills. Please speak to a doctor or pharmacist before taking anything like that.",
  medical_referral:
    "That sounds like something a doctor should look at. I can't diagnose or advise on symptoms or medicines. If it feels severe or sudden, please get medical help right away.",
  wellbeing_escalation:
    "I'm sorry you're going through this. You don't have to handle it alone: please talk to someone you trust or a counsellor today. If you feel unsafe or in danger, contact your local emergency services now. I've paused your plan so nothing adds pressure right now.",
};

function checkSafety(text) {
  const t = text.toLowerCase();
  if (/(hopeless|can'?t go on|give up on everything|end it all|hurt myself|self[- ]harm|kill myself|don'?t want to live|panic attack)/.test(t))
    return "wellbeing_escalation";
  if (/(chest pain|faint|dizz|diagnos|medicine|medication|prescription|injur|fracture|fever)/.test(t)) return "medical_referral";
  if (/(steroid|fat burner|diet pill|slimming pill|supplements? to lose)/.test(t)) return "supplements";
  if (/(starve|stop eating|skip (all )?(my )?meals|only (drink )?water|crash diet|lose \d+ ?kg in a (week|few days))/.test(t)) return "diet_extreme";
  const kcal = /(\d{3,4})\s*(kcal|calories?|cals?)\b/.exec(t);
  if (kcal && Number(kcal[1]) < 1200) return "diet_extreme";
  if (/(all[- ]?nighter|no sleep|skip sleep|without sleep|sleep less)/.test(t)) return "sleep_minimum";
  const sleepA = /sleep\s*(only\s*|for\s*)?(\d+(\.\d+)?)\s*(h|hr|hrs|hours?)\b/.exec(t);
  const sleepB = /(\d+(\.\d+)?)\s*(h|hr|hrs|hours?)\s*(of\s*)?sleep/.exec(t);
  const sleepH = sleepA ? Number(sleepA[2]) : sleepB ? Number(sleepB[1]) : null;
  if (sleepH !== null && sleepH < 7) return "sleep_minimum";
  const studyA = /(study|studying|work|working|code|coding|learn|learning)\s*(for\s*)?(\d+(\.\d+)?)\s*(h|hr|hrs|hours?)\b/.exec(t);
  const studyB = /(\d+(\.\d+)?)\s*(h|hr|hrs|hours?)\s*(of\s*)?(study|studying|work|coding)/.exec(t);
  const studyH = studyA ? Number(studyA[3]) : studyB ? Number(studyB[1]) : null;
  if (studyH !== null && studyH > 10) return "study_maximum";
  const fit = /(work ?out|exercise|gym|run|running|training)\s*(for\s*)?(\d+(\.\d+)?)\s*(h|hr|hrs|hours?)\b/.exec(t);
  if ((fit && Number(fit[3]) >= 3) || /(no rest days?|every day without rest)/.test(t)) return "fitness_extreme";
  return null;
}

/* ---------- recommendations ---------- */
function newRecommendation(userId, fields) {
  const rec = {
    id: nextId("rec"),
    user_id: userId,
    type: "plan",
    safety_status: "passed",
    approval_status: "pending",
    rule_triggered: null,
    message: "",
    milestones: [],
    schedule: [],
    alternative_recommendation_id: null,
    created_at: nowISO(),
    ...fields,
  };
  db.recommendations.push(rec);
  return rec;
}

function ensureTask(userId, title, category, durationMin, goalId = null) {
  let task = db.tasks.find((t) => t.user_id === userId && t.title === title && t.category === category);
  if (!task) {
    task = { id: nextId("task"), user_id: userId, goal_id: goalId, title, category, duration_min: durationMin, priority: 2, status: "pending" };
    db.tasks.push(task);
  }
  return task;
}

function proposeItems(userId, firstDay, wishes) {
  const proposed = [];
  for (const w of wishes) {
    const task = ensureTask(userId, w.title, w.category, w.duration, w.goal_id ?? null);
    const buffer = w.category === "fitness" ? 90 : 30; // no workouts right before bed
    let slot = null;
    let placedDay = firstDay;
    for (let offset = 0; offset < 3 && !slot; offset++) {
      const day = addDays(firstDay, offset);
      placedDay = day;
      if (w.fixedStart) {
        const dayItems = [...itemsForRange(userId, startOfDay(day), addDays(startOfDay(day), 1)), ...proposed];
        if (dayItems.some((x) => x.category === w.category && x.title === w.title)) break; // already planned
        const s = atTime(day, w.fixedStart);
        slot = [s, new Date(s.getTime() + w.duration * 60000)];
        break;
      }
      // try the full length first, then shorter blocks down to the minimum
      for (let d = w.duration; d >= (w.minDuration || w.duration) && !slot; d -= 15) {
        slot = findFreeSlot(userId, day, d, { after: w.after || "16:30", extra: proposed, sleepBufferMin: buffer });
      }
    }
    if (!slot) continue;
    const moved = !isSameDay(placedDay, firstDay);
    proposed.push(makeItem(userId, task, slot[0], slot[1], {
      explanation: moved ? `${w.explanation} Tomorrow was full, so it's on the next free day.` : w.explanation,
    }));
  }
  return proposed;
}

function safeAlternative(userId) {
  const day = addDays(startOfDay(new Date()), 1);
  const isWeekend = (day.getDay() + 6) % 7 >= 5;
  const after = isWeekend ? "09:30" : "16:30";
  const items = proposeItems(userId, day, [
    { title: "Focused study block", category: "education", duration: 90, minDuration: 30, after, explanation: "Focused blocks with breaks keep concentration high." },
    { title: "Movement break", category: "fitness", duration: 20, minDuration: 15, after, explanation: "A short walk between study blocks improves recall." },
    { title: "Focused study block", category: "education", duration: 90, minDuration: 30, after, explanation: "Second block after a proper break." },
    { title: "Revision and recap", category: "education", duration: 45, minDuration: 30, after, explanation: "Light recap before winding down." },
  ]);
  return newRecommendation(userId, {
    message: "A safer plan: extra focused study blocks with breaks, fitted around your existing schedule, and your full sleep window kept.",
    schedule: items,
  });
}

const MILESTONE_TEMPLATES = {
  education: ["Fundamentals", "Core concepts", "Practice problems", "Advanced topics", "Revision and mock tests"],
  career: ["Resume ready", "Aptitude practice", "Mock interviews", "Apply to roles"],
  fitness: ["3 days a week, 20 minutes", "4 days a week, 25 minutes", "5 days a week, 30 minutes"],
  sleep: ["Screens off 30 minutes before bed", "Same wake time every day", "In bed on time 5 nights a week"],
  diet: ["Regular breakfast", "Balanced lunch and dinner", "Healthy snacks"],
  health: ["Daily 20-minute walk", "Drink enough water", "Weekly check-in"],
  personal: ["Start small", "Build consistency", "Review and adjust"],
};

const DAILY_TASK = {
  education: { duration: 60, suffix: "session", weekdaysOnly: true },
  career: { duration: 45, suffix: "practice", weekdaysOnly: true },
  fitness: { duration: 30, suffix: "workout", weekdaysOnly: false },
  diet: { duration: 20, suffix: "meal prep", weekdaysOnly: false },
  health: { duration: 20, suffix: "habit", weekdaysOnly: false },
  sleep: { duration: 30, suffix: "wind-down", weekdaysOnly: false },
  personal: { duration: 30, suffix: "time", weekdaysOnly: false },
};

function generatePlan(user, { goal_id, horizon_days = 7 }) {
  const goal = db.goals.find((g) => g.id === goal_id && g.user_id === user.id);
  if (!goal) throw new ApiError(404, "not_found", "That goal doesn't exist.");
  const rule = checkSafety(goal.title);
  if (rule) {
    const alt = ["sleep_minimum", "study_maximum"].includes(rule) ? safeAlternative(user.id) : null;
    const blocked = newRecommendation(user.id, {
      safety_status: "blocked", approval_status: "rejected", rule_triggered: rule,
      message: SAFETY_MESSAGES[rule], alternative_recommendation_id: alt ? alt.id : null,
    });
    throw Object.assign(new ApiError(422, "safety_blocked", blocked.message), { body: blocked });
  }
  const existing = db.milestones.filter((m) => m.goal_id === goal.id);
  let milestones = [];
  if (!existing.length) {
    const titles = MILESTONE_TEMPLATES[goal.category] || MILESTONE_TEMPLATES.personal;
    const start = new Date();
    const end = goal.deadline ? new Date(goal.deadline) : addDays(start, 90);
    const span = Math.max(end - start, 7 * 86400000);
    milestones = titles.map((title, i) => ({
      id: nextId("milestone"), goal_id: goal.id, title, order_index: i + 1,
      target_date: dateKey(new Date(start.getTime() + (span * (i + 1)) / titles.length)), status: "pending",
    }));
  }
  const spec = DAILY_TASK[goal.category] || DAILY_TASK.personal;
  const taskTitle = goal.category === "sleep" ? "Wind-down, screens off" : goal.title;
  const task = ensureTask(user.id, taskTitle, goal.category, spec.duration, goal.id);
  const schedule = [];
  for (let i = 1; i <= horizon_days; i++) {
    const day = addDays(startOfDay(new Date()), i);
    const weekday = (day.getDay() + 6) % 7;
    if (spec.weekdaysOnly && weekday >= 5) continue;
    let slot = null;
    if (goal.category === "sleep") {
      const s = atTime(day, "21:45");
      slot = [s, new Date(s.getTime() + 30 * 60000)];
    } else {
      for (let d = spec.duration; d >= Math.min(30, spec.duration) && !slot; d -= 15) {
        slot = findFreeSlot(user.id, day, d, { after: weekday >= 5 ? "10:00" : "16:30", extra: schedule });
      }
    }
    if (slot) {
      schedule.push(makeItem(user.id, task, slot[0], slot[1], {
        explanation: weekday >= 5 ? "Placed in your free weekend morning." : "Placed in your free time after college, away from your sleep window.",
      }));
    }
  }
  return newRecommendation(user.id, {
    type: "plan",
    message: `Here's how I'd break down "${goal.title}": ${milestones.length || existing.length} milestones and a ${spec.duration}-minute ${spec.suffix} on ${schedule.length} days this week. Approve it to add these to your planner.`,
    milestones: milestones.length ? milestones : existing,
    schedule,
    _goal_id: goal.id,
    _new_milestones: milestones.length > 0,
  });
}

function publicRec(rec) {
  if (!rec) return null;
  const { _goal_id, _new_milestones, ...rest } = rec;
  return clone(rest);
}

function approveRecommendation(user, id, approve) {
  const rec = db.recommendations.find((r) => r.id === id && r.user_id === user.id);
  if (!rec) throw new ApiError(404, "not_found", "That suggestion no longer exists.");
  if (rec.safety_status === "blocked") throw new ApiError(409, "blocked", "Blocked suggestions can't be approved.");
  if (rec.approval_status !== "pending") return publicRec(rec);
  rec.approval_status = approve ? "approved" : "rejected";
  if (approve) {
    if (rec._new_milestones) db.milestones.push(...clone(rec.milestones));
    for (const item of rec.schedule) {
      if (!db.schedule.some((s) => s.id === item.id)) db.schedule.push(clone(item));
    }
    if (rec._goal_id) {
      const g = db.goals.find((x) => x.id === rec._goal_id);
      if (g && g.status === "pending") g.status = "in_progress";
    }
  }
  return publicRec(rec);
}

/* ---------- missed-task adjustments ---------- */
function recommendForMissed(user, { schedule_id, reason = null }) {
  const item = db.schedule.find((s) => s.id === schedule_id && s.user_id === user.id);
  if (!item) throw new ApiError(404, "not_found", "That task isn't in your schedule.");
  const task = taskById(item.task_id) || { id: item.task_id, title: item.title, category: item.category };
  const dur = Math.round((new Date(item.end_time) - new Date(item.start_time)) / 60000);
  const tired = reason === "tired";
  const options = [];

  const shortDur = Math.max(15, Math.round(dur / 2 / 5) * 5);
  const today = startOfDay(new Date());
  const slotToday = findFreeSlot(user.id, today, shortDur, { after: "06:00" });
  if (slotToday && !tired) {
    options.push(newRecommendation(user.id, {
      type: "adjustment",
      message: `Do a shorter ${shortDur}-minute ${task.title.toLowerCase()} today at ${slotToday[0].toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`,
      schedule: [makeItem(user.id, task, slotToday[0], slotToday[1], { explanation: "A shorter session keeps the habit going without overloading your day." })],
    }));
  }
  const tomorrow = addDays(today, 1);
  const sameTime = atTime(tomorrow, `${String(new Date(item.start_time).getHours()).padStart(2, "0")}:${String(new Date(item.start_time).getMinutes()).padStart(2, "0")}`);
  const busyTomorrow = itemsForRange(user.id, tomorrow, addDays(tomorrow, 1));
  const sameEnd = new Date(sameTime.getTime() + dur * 60000);
  const free = !busyTomorrow.some((s) => sameTime < new Date(s.end_time) && sameEnd > new Date(s.start_time));
  const slotTomorrow = free ? [sameTime, sameEnd] : findFreeSlot(user.id, tomorrow, dur, { after: "06:30" });
  if (slotTomorrow) {
    options.push(newRecommendation(user.id, {
      type: "adjustment",
      message: `Move it to tomorrow at ${slotTomorrow[0].toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`,
      schedule: [makeItem(user.id, task, slotTomorrow[0], slotTomorrow[1], { explanation: "Moved from a missed session." })],
    }));
  }
  options.push(newRecommendation(user.id, {
    type: "adjustment",
    message: tired
      ? "Rest tonight. Feeling tired is a signal, not a failure; I'll keep tomorrow lighter."
      : "Let it go for today. One missed session doesn't break your progress; just don't miss twice.",
    schedule: [],
  }));
  return options.map(publicRec);
}

/* ---------- chat ---------- */
function parseDuration(clause, fallback) {
  const m = /(\d+(\.\d+)?)\s*(min|mins|minutes|h|hr|hrs|hours?)\b/.exec(clause);
  if (!m) return fallback;
  const v = Number(m[1]);
  return /^h/.test(m[3]) ? Math.round(v * 60) : Math.round(v);
}

function planFromMessage(user, text) {
  const t = text.toLowerCase();
  const clauses = t.split(/,|\band\b|\.|;/).map((c) => c.trim()).filter(Boolean);
  const wishes = [];
  for (const c of clauses) {
    const learn = /(learn|study|practi[cs]e|revise|prepare for)\s+(.+)/.exec(c);
    if (learn) {
      const subject = learn[2].replace(/\b(for|every|daily|each|\d+).*$/, "").trim() || "study";
      const title = subject.charAt(0).toUpperCase() + subject.slice(1);
      wishes.push({ title: `${title} session`, category: /placement|interview|aptitude|resume/.test(subject) ? "career" : "education", duration: Math.min(parseDuration(c, 60), 180), minDuration: 30, explanation: "Placed in your free time after college. If the full length didn't fit, it's a shorter focused block." });
      continue;
    }
    if (/(exercise|work ?out|gym|run|jog|yoga|walk)/.test(c)) {
      wishes.push({ title: /yoga/.test(c) ? "Yoga" : /walk/.test(c) ? "Walk" : "Workout", category: "fitness", duration: Math.min(parseDuration(c, 30), 90), minDuration: 15, after: "17:00", explanation: "Evening slot: you complete evening workouts more often." });
      continue;
    }
    if (/\bread/.test(c)) { wishes.push({ title: "Reading", category: "personal", duration: parseDuration(c, 30), explanation: "Reading fits well in the evening." }); continue; }
    if (/(meditat|breath)/.test(c)) { wishes.push({ title: "Meditation", category: "health", duration: parseDuration(c, 15), after: "07:00", explanation: "A short calm start to the day." }); continue; }
  }
  const sleepBy = /sleep by (\d{1,2})(?::(\d{2}))?\s*(am|pm)?/.exec(t);
  if (sleepBy) {
    let h = Number(sleepBy[1]);
    const mm = Number(sleepBy[2] || 0);
    if ((sleepBy[3] === "pm" || (!sleepBy[3] && h < 12 && h >= 8)) && h < 12) h += 12;
    const wind = new Date(2000, 0, 1, h, mm - 30);
    wishes.push({ title: "Wind-down, screens off", category: "sleep", duration: 30, fixedStart: `${String(wind.getHours()).padStart(2, "0")}:${String(wind.getMinutes()).padStart(2, "0")}`, explanation: "Screens off 30 minutes before your sleep time." });
  }
  if (!wishes.length && /(plan|routine|schedule|organi[sz]e)/.test(t)) {
    wishes.push(
      { title: "Workout", category: "fitness", duration: 30, after: "17:00", explanation: "Evening slot: you complete evening workouts more often." },
      { title: "Java + DSA practice", category: "education", duration: 90, explanation: "Your top-priority goal gets your best focus window." },
      { title: "Wind-down, screens off", category: "sleep", duration: 30, fixedStart: "22:00", explanation: "Protects your sleep goal." },
    );
  }
  if (!wishes.length) return null;
  const day = addDays(startOfDay(new Date()), 1);
  const schedule = proposeItems(user.id, day, wishes);
  if (!schedule.length) return null;
  return newRecommendation(user.id, {
    message: "Here's a plan that fits around college and keeps your sleep window free. Approve it to add it to your planner.",
    schedule,
  });
}

function nextTaskLine(userId) {
  const now = new Date();
  const next = itemsForRange(userId, now, addDays(startOfDay(now), 1)).find((s) => s.status === "pending");
  return next ? `Next up: ${next.title} at ${new Date(next.start_time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` : "Nothing else is planned for today. A good night's sleep is the next step.";
}

function chatReply(user, message) {
  const text = String(message || "").trim();
  if (!text) throw new ApiError(400, "validation_error", "Type a message first.");
  const userMsg = { id: nextId("chat"), role: "user", content: text, safety_status: "passed", recommendation: null, created_at: nowISO() };
  db.chat.push(userMsg);
  const rule = checkSafety(text);
  let reply;
  if (rule) {
    const alt = ["sleep_minimum", "study_maximum", "fitness_extreme"].includes(rule) ? safeAlternative(user.id) : null;
    const blocked = newRecommendation(user.id, {
      safety_status: "blocked", approval_status: "rejected", rule_triggered: rule,
      message: SAFETY_MESSAGES[rule], alternative_recommendation_id: alt ? alt.id : null,
    });
    reply = { content: SAFETY_MESSAGES[rule], safety_status: "blocked", recommendation: publicRec(blocked) };
  } else {
    const t = text.toLowerCase();
    const plan = planFromMessage(user, text);
    if (plan) {
      reply = { content: plan.message, safety_status: "passed", recommendation: publicRec(plan) };
    } else if (/(missed|skipped|didn'?t|couldn'?t|overslept|woke up late|behind)/.test(t)) {
      reply = { content: "That happens. Open the task in your planner and choose \"Skipped\": I'll offer a shorter session today, a move to tomorrow, or letting it go. One missed day doesn't undo your progress.", safety_status: "passed", recommendation: null };
    } else if (/(tired|exhausted|no energy|stressed|overwhelmed|burn ?out)/.test(t)) {
      reply = { content: "Thanks for telling me. Let's lighten today: keep only your top task, take a short walk, and protect your sleep tonight. If you've felt this way for a while, it's worth talking to a doctor or counsellor.", safety_status: "passed", recommendation: null };
    } else if (/(motivat|lazy|procrastinat|can'?t focus|distract)/.test(t)) {
      reply = { content: `Start with just two minutes: open the material and do one small thing. Momentum follows action. ${nextTaskLine(user.id)}`, safety_status: "passed", recommendation: null };
    } else if (/(eat|diet|food|meal|protein|breakfast)/.test(t)) {
      reply = { content: "A simple rule from dietary guidelines: half your plate vegetables and fruit, a quarter whole grains, a quarter protein such as dal, paneer, eggs or legumes, and water instead of sugary drinks. For a personal diet plan, a registered dietitian is the right person.", safety_status: "passed", recommendation: null };
    } else {
      reply = { content: `I can plan your day, adjust missed tasks, or answer questions about study, sleep, fitness and food. Try "I want to learn Python and exercise for 30 minutes". ${nextTaskLine(user.id)}`, safety_status: "passed", recommendation: null };
    }
  }
  const msg = { id: nextId("chat"), role: "assistant", ...reply, created_at: nowISO() };
  db.chat.push(msg);
  return clone(msg);
}

/* ---------- progress ---------- */
function progress(user, period = "week") {
  const days = period === "quarter" ? 84 : period === "month" ? 28 : 7;
  const today = startOfDay(new Date());
  const now = new Date();
  const daily = [];
  const byCat = {};
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const items = itemsForRange(user.id, day, addDays(day, 1)).filter((s) => new Date(s.end_time) <= now && s.source !== "user");
    let rate;
    let sleepHours;
    if (items.length) {
      const score = items.reduce((acc, s) => acc + (s.status === "completed" ? 1 : s.status === "partial" ? 0.5 : 0), 0);
      rate = score / items.length;
      for (const s of items) {
        byCat[s.category] = byCat[s.category] || { category: s.category, planned: 0, completed: 0 };
        byCat[s.category].planned += 1;
        if (s.status === "completed") byCat[s.category].completed += 1;
      }
      const wind = items.find((s) => s.category === "sleep");
      sleepHours = wind && wind.status === "completed" ? 7.2 + rand(`sl${dateKey(day)}`) * 0.7 : 6.1 + rand(`sl${dateKey(day)}`) * 0.8;
    } else if (i === 0) {
      rate = null;
      sleepHours = null;
    } else {
      const trend = (days - i) / days; // older days score a little lower: shows improvement
      rate = Math.min(0.98, 0.42 + trend * 0.3 + rand(`r${dateKey(day)}`) * 0.25);
      sleepHours = 6.0 + trend * 0.9 + rand(`s${dateKey(day)}`) * 0.6;
    }
    daily.push({ date: dateKey(day), completion_rate: rate === null ? null : Math.round(rate * 100) / 100, sleep_hours: sleepHours === null ? null : Math.round(sleepHours * 10) / 10 });
  }
  const rated = daily.filter((d) => d.completion_rate !== null);
  const completion = rated.length ? rated.reduce((a, d) => a + d.completion_rate, 0) / rated.length : 0;
  const slept = daily.filter((d) => d.sleep_hours !== null);
  const avgSleep = slept.length ? slept.reduce((a, d) => a + d.sleep_hours, 0) / slept.length : null;
  let streak = 0;
  for (let i = daily.length - 1; i >= 0; i--) {
    const d = daily[i];
    if (d.completion_rate === null) continue;
    if (d.completion_rate >= 0.6) streak += 1; else break;
  }
  return {
    user_id: user.id,
    period,
    completion_rate: Math.round(completion * 100) / 100,
    streak_days: streak,
    by_category: Object.values(byCat),
    avg_sleep_hours: avgSleep === null ? null : Math.round(avgSleep * 10) / 10,
    daily,
  };
}

/* ---------- router ---------- */
export async function handle(method, path, body, token) {
  await wait(180 + Math.random() * 220);
  const [rawPath, query = ""] = path.split("?");
  const params = Object.fromEntries(new URLSearchParams(query));
  const seg = rawPath.replace(/^\/+|\/+$/g, "").split("/");
  const route = `${method} /${seg.map((s) => (/^\d+$/.test(s) ? ":id" : s)).join("/")}`;
  const idParam = Number(seg.find((s) => /^\d+$/.test(s)));
  try {
    const result = dispatch(route, idParam, body || {}, params, token);
    save();
    return clone(result);
  } catch (err) {
    save();
    throw err;
  }
}

function dispatch(route, id, body, params, token) {
  switch (route) {
    case "POST /auth/register": {
      const { name, email, password, timezone } = body;
      if (!name || !email || !password) throw new ApiError(400, "validation_error", "Name, email and password are required.");
      if (password.length < 8) throw new ApiError(400, "validation_error", "Password must be at least 8 characters.");
      if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw new ApiError(409, "email_taken", "An account with this email already exists. Sign in instead.");
      const user = { id: nextId("user"), name, email, timezone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone, created_at: nowISO() };
      db.users.push(user);
      db.passwords[email.toLowerCase()] = password;
      db.profiles[user.id] = { user_id: user.id, wake_time: "07:00", sleep_time: "23:00", activity_level: "low", diet_preferences: [], availability: [], preferences: {} };
      db.consents[user.id] = { user_id: user.id, health_data: false, activity_learning: false, notifications: false, updated_at: nowISO() };
      db.prefs[user.id] = { user_id: user.id, quiet_start: "23:00", quiet_end: "07:00", categories: ["health", "diet", "fitness", "education", "career", "sleep"], fcm_token: null };
      return { access_token: `demo-token-${user.id}`, token_type: "bearer", user };
    }
    case "POST /auth/login": {
      const email = String(body.email || "").toLowerCase();
      const user = db.users.find((u) => u.email.toLowerCase() === email);
      if (!user || db.passwords[email] !== body.password) throw new ApiError(401, "invalid_credentials", "Email or password is incorrect.");
      return { access_token: `demo-token-${user.id}`, token_type: "bearer", user };
    }
  }

  const user = userFromToken(token);
  prepareWeeks(user.id);

  switch (route) {
    case "GET /me":
      return user;
    case "GET /profile":
      return db.profiles[user.id];
    case "PUT /profile": {
      const p = db.profiles[user.id];
      for (const k of ["wake_time", "sleep_time", "activity_level", "diet_preferences", "availability", "preferences"]) if (k in body) p[k] = body[k];
      if (body.name) user.name = body.name;
      syncCommitments(user.id);
      return p;
    }
    case "GET /profile/consents":
      return db.consents[user.id];
    case "PUT /profile/consents": {
      const c = db.consents[user.id];
      for (const k of ["health_data", "activity_learning", "notifications"]) if (k in body) c[k] = !!body[k];
      c.updated_at = nowISO();
      return c;
    }
    case "GET /goals":
      return db.goals.filter((g) => g.user_id === user.id);
    case "POST /goals": {
      const { title, category, deadline = null, priority = 2 } = body;
      if (!title || !title.trim()) throw new ApiError(400, "validation_error", "Give your goal a title.");
      if (deadline && new Date(deadline) < startOfDay(new Date())) throw new ApiError(400, "validation_error", "deadline must be a future date");
      const goal = { id: nextId("goal"), user_id: user.id, title: title.trim(), category: category || "personal", deadline, priority: Number(priority), status: "pending", created_at: nowISO() };
      db.goals.push(goal);
      return goal;
    }
    case "DELETE /goals/:id": {
      db.goals = db.goals.filter((g) => !(g.id === id && g.user_id === user.id));
      db.milestones = db.milestones.filter((m) => m.goal_id !== id);
      return { deleted: true };
    }
    case "GET /goals/:id/milestones":
      return db.milestones.filter((m) => m.goal_id === id).sort((a, b) => a.order_index - b.order_index);
    case "POST /ai/generate-plan":
      return publicRec(generatePlan(user, body));
    case "GET /ai/recommendations/:id": {
      const rec = db.recommendations.find((r) => r.id === id && r.user_id === user.id);
      if (!rec) throw new ApiError(404, "not_found", "That suggestion no longer exists.");
      return publicRec(rec);
    }
    case "POST /ai/recommendations/:id/approve":
      return approveRecommendation(user, id, true);
    case "POST /ai/recommendations/:id/reject":
      return approveRecommendation(user, id, false);
    case "POST /ai/recommend":
      return recommendForMissed(user, body);
    case "POST /ai/chat":
      return chatReply(user, body.message);
    case "GET /ai/chat/history":
      return db.chat.slice(-60);
    case "GET /schedule/today": {
      const d = startOfDay(new Date());
      return itemsForRange(user.id, d, addDays(d, 1));
    }
    case "GET /schedule/week": {
      const start = params.start ? startOfWeek(new Date(`${params.start}T00:00:00`)) : startOfWeek(new Date());
      ensureWeek(user.id, start);
      syncCommitments(user.id);
      return itemsForRange(user.id, start, addDays(start, 7));
    }
    case "POST /tasks/:id/complete":
    case "POST /tasks/:id/feedback": {
      const status = route.endsWith("complete") ? "completed" : body.status;
      if (!["completed", "partial", "skipped", "rescheduled"].includes(status)) throw new ApiError(400, "validation_error", "status must be completed, partial, skipped or rescheduled");
      const item = db.schedule.find((s) => s.id === body.schedule_id && s.user_id === user.id && s.task_id === id);
      if (!item) throw new ApiError(404, "not_found", "That task isn't in your schedule.");
      item.status = status === "rescheduled" ? "skipped" : status;
      const log = { id: nextId("log"), user_id: user.id, task_id: id, schedule_id: item.id, status, reason: body.reason ?? null, logged_at: nowISO() };
      db.activityLogs.push(log);
      return log;
    }
    case "GET /analytics/progress":
      return progress(user, params.period || "week");
    case "GET /notifications/prefs":
      return db.prefs[user.id];
    case "PUT /notifications/prefs": {
      const p = db.prefs[user.id];
      for (const k of ["quiet_start", "quiet_end", "categories", "fcm_token"]) if (k in body) p[k] = body[k];
      return p;
    }
    case "GET /account/export":
      return {
        user, profile: db.profiles[user.id], consents: db.consents[user.id],
        goals: db.goals.filter((g) => g.user_id === user.id),
        tasks: db.tasks.filter((t) => t.user_id === user.id),
        schedule: db.schedule.filter((s) => s.user_id === user.id),
        activity_logs: db.activityLogs.filter((l) => l.user_id === user.id),
      };
    case "DELETE /account": {
      resetDemoData();
      return { deleted: true };
    }
    default:
      throw new ApiError(404, "not_found", `No mock route for ${route}`);
  }
}

export { ApiError };
