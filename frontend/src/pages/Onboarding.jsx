import { useState } from "react";
import { api } from "../api/client.js";
import { useApp } from "../context/AppContext.jsx";
import { CATEGORIES } from "../utils/categories.jsx";
import { DAY_KEYS, DAY_SHORT } from "../utils/time.js";

const GOAL_IDEAS = [
  { title: "Learn a programming language", category: "education" },
  { title: "Exercise 30 minutes, 5 days a week", category: "fitness" },
  { title: "Sleep 7.5 hours every night", category: "sleep" },
  { title: "Prepare for placements", category: "career" },
  { title: "Eat three balanced meals a day", category: "diet" },
  { title: "Walk 20 minutes every morning", category: "health" },
];

export default function Onboarding() {
  const { user, setProfile, toast } = useApp();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [routine, setRoutine] = useState({ wake_time: "06:30", sleep_time: "22:30", activity_level: "low" });
  const [commit, setCommit] = useState({ label: "college", start_time: "09:00", end_time: "16:00", days: ["mon", "tue", "wed", "thu", "fri"] });
  const [goals, setGoals] = useState([GOAL_IDEAS[0], GOAL_IDEAS[2]]);
  const [custom, setCustom] = useState("");
  const [prefs, setPrefs] = useState({ workout_time: "evening", diet: "" });
  const [consents, setConsents] = useState({ health_data: false, activity_learning: true, notifications: true });

  const toggleGoal = (g) => setGoals((gs) => (gs.some((x) => x.title === g.title) ? gs.filter((x) => x.title !== g.title) : [...gs, g]));
  const toggleDay = (d) => setCommit((c) => ({ ...c, days: c.days.includes(d) ? c.days.filter((x) => x !== d) : [...c.days, d] }));

  const sleepHours = (() => {
    const [sh, sm] = routine.sleep_time.split(":").map(Number);
    const [wh, wm] = routine.wake_time.split(":").map(Number);
    let mins = wh * 60 + wm - (sh * 60 + sm);
    if (mins <= 0) mins += 1440;
    return mins / 60;
  })();

  const finish = async () => {
    setBusy(true);
    try {
      const all = [...goals];
      if (custom.trim()) all.push({ title: custom.trim(), category: "personal" });
      await api.updateConsents(consents);
      for (const g of all) await api.createGoal({ title: g.title, category: g.category, deadline: null, priority: 2 });
      const profile = await api.updateProfile({
        ...routine,
        diet_preferences: prefs.diet ? prefs.diet.split(",").map((s) => s.trim()).filter(Boolean) : [],
        availability: commit.days.map((day) => ({ day, start_time: commit.start_time, end_time: commit.end_time, label: commit.label || "commitment" })),
        preferences: { workout_time: prefs.workout_time, onboarded: true },
      });
      setProfile(profile);
      toast("You're all set. Open a goal and let the assistant plan it.");
      window.location.hash = "#goals";
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    {
      title: `Hi ${user?.name?.split(" ")[0] || "there"}, what does your day look like?`,
      body: (
        <div className="form-grid">
          <div className="row-2">
            <label className="field"><span>I usually wake up at</span><input className="input" type="time" value={routine.wake_time} onChange={(e) => setRoutine({ ...routine, wake_time: e.target.value })} /></label>
            <label className="field"><span>I want to sleep by</span><input className="input" type="time" value={routine.sleep_time} onChange={(e) => setRoutine({ ...routine, sleep_time: e.target.value })} /></label>
          </div>
          <p className="small" style={{ color: sleepHours >= 7 ? "var(--safe)" : "var(--danger)", fontWeight: 650 }}>
            {sleepHours >= 7 ? `That's ${sleepHours.toFixed(1)} hours of sleep. Good.` : `That's only ${sleepHours.toFixed(1)} hours of sleep. Plans will always protect at least 7 hours.`}
          </p>
          <label className="field"><span>How active are you right now?</span>
            <select className="select" value={routine.activity_level} onChange={(e) => setRoutine({ ...routine, activity_level: e.target.value })}>
              <option value="low">Mostly sitting</option>
              <option value="moderate">Some exercise each week</option>
              <option value="high">Regular training</option>
            </select>
          </label>
        </div>
      ),
    },
    {
      title: "When are you busy every week?",
      body: (
        <div className="form-grid">
          <label className="field"><span>Commitment</span><input className="input" value={commit.label} onChange={(e) => setCommit({ ...commit, label: e.target.value })} placeholder="college, work, tuition…" /></label>
          <div className="row-2">
            <label className="field"><span>From</span><input className="input" type="time" value={commit.start_time} onChange={(e) => setCommit({ ...commit, start_time: e.target.value })} /></label>
            <label className="field"><span>To</span><input className="input" type="time" value={commit.end_time} onChange={(e) => setCommit({ ...commit, end_time: e.target.value })} /></label>
          </div>
          <div className="field"><span>On these days</span>
            <div className="row" style={{ gap: 6 }}>
              {DAY_KEYS.map((d, i) => <button key={d} type="button" className="chip" aria-pressed={commit.days.includes(d)} onClick={() => toggleDay(d)}>{DAY_SHORT[i]}</button>)}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "What do you want to work on?",
      body: (
        <div className="form-grid">
          <div className="choice-grid">
            {GOAL_IDEAS.map((g) => {
              const c = CATEGORIES[g.category];
              return (
                <button key={g.title} type="button" className="choice" style={{ "--c": c.color }} aria-pressed={goals.some((x) => x.title === g.title)} onClick={() => toggleGoal(g)}>
                  <c.Icon aria-hidden="true" /> {g.title}
                </button>
              );
            })}
          </div>
          <label className="field"><span>Something else?</span><input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Read 10 pages a day" /></label>
          <div className="row-2">
            <label className="field"><span>Best time to exercise</span>
              <select className="select" value={prefs.workout_time} onChange={(e) => setPrefs({ ...prefs, workout_time: e.target.value })}>
                <option value="morning">Morning</option><option value="evening">Evening</option><option value="any">No preference</option>
              </select>
            </label>
            <label className="field"><span>Food preferences (optional)</span><input className="input" value={prefs.diet} onChange={(e) => setPrefs({ ...prefs, diet: e.target.value })} placeholder="vegetarian, no peanuts…" /></label>
          </div>
        </div>
      ),
    },
    {
      title: "Your data, your choice",
      body: (
        <div>
          {[
            ["activity_learning", "Learn from my check-ins", "Uses your done and skipped tasks to suggest better times. Stays in your account."],
            ["notifications", "Send reminders", "Gentle nudges before tasks. Quiet hours respect your sleep."],
            ["health_data", "Use health details I share", "Optional. Only used to keep suggestions safe for you."],
          ].map(([key, title, desc]) => (
            <div className="consent" key={key}>
              <div><b>{title}</b><p className="small muted">{desc}</p></div>
              <label className="toggle"><input type="checkbox" checked={consents[key]} onChange={(e) => setConsents({ ...consents, [key]: e.target.checked })} aria-label={title} /><span /></label>
            </div>
          ))}
          <p className="small muted" style={{ marginTop: 12 }}>This assistant gives general wellness and study guidance, not medical advice.</p>
        </div>
      ),
    },
  ];

  const last = step === steps.length - 1;
  return (
    <div className="onboard">
      <p className="muted small">Step {step + 1} of {steps.length}</p>
      <div className="steps" aria-hidden="true">{steps.map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
      <div className="panel" style={{ padding: 28 }}>
        <h1 style={{ fontSize: 24, marginBottom: 20 }}>{steps[step].title}</h1>
        {steps[step].body}
        <div className="modal-foot">
          {step > 0 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
          {last
            ? <button className="btn btn-primary" onClick={finish} disabled={busy || (!goals.length && !custom.trim())}>{busy ? <span className="spinner" /> : "Finish setup"}</button>
            : <button className="btn btn-primary" onClick={() => setStep(step + 1)}>Continue</button>}
        </div>
      </div>
    </div>
  );
}
