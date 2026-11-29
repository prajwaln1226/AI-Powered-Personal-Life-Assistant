import { useState } from "react";
import { FiShield, FiRefreshCw, FiMoon } from "react-icons/fi";
import { api, USE_MOCKS } from "../api/client.js";
import { useApp } from "../context/AppContext.jsx";
import DayDial from "../components/DayDial.jsx";
import { atTime, toLocalISO } from "../utils/time.js";

const PREVIEW = (() => {
  const d = new Date();
  const mk = (id, title, category, a, b, status) => ({ id, title, category, start_time: toLocalISO(atTime(d, a)), end_time: toLocalISO(atTime(d, b)), status });
  return [
    mk(1, "Morning walk", "health", "06:45", "07:05", "completed"),
    mk(2, "Breakfast", "diet", "07:30", "07:50", "completed"),
    mk(3, "College", "education", "09:00", "16:00", "completed"),
    mk(4, "Evening workout", "fitness", "17:30", "18:00", "pending"),
    mk(5, "Java + DSA practice", "education", "18:30", "20:30", "pending"),
    mk(6, "Dinner", "diet", "20:30", "21:00", "pending"),
    mk(7, "Aptitude practice", "career", "21:00", "21:45", "pending"),
  ];
})();

export default function Login() {
  const { signIn } = useApp();
  const [mode, setMode] = useState("signin");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = mode === "signin"
        ? await api.login(form.email, form.password)
        : await api.register({ ...form, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      await signIn(res);
      window.location.hash = mode === "signup" ? "#onboarding" : "#dashboard";
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const demo = async () => {
    setBusy(true);
    try {
      await signIn(await api.login("rahul@example.com", "demo1234"));
      window.location.hash = "#dashboard";
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="auth">
      <section className="auth-art">
        <div>
          <h1>Plan a day you can actually keep.</h1>
          <p>Your personal assistant for study, health, fitness, food and sleep. It plans around your commitments, adjusts when life happens, and never trades your sleep or health for productivity.</p>
        </div>
        <div className="dial-wrap"><DayDial items={PREVIEW} compact /></div>
        <div className="row" style={{ gap: 18, color: "rgba(255,255,255,.8)", fontSize: 14 }}>
          <span className="row" style={{ gap: 6 }}><FiShield aria-hidden="true" /> Safety-checked plans</span>
          <span className="row" style={{ gap: 6 }}><FiRefreshCw aria-hidden="true" /> Adapts when you miss a task</span>
          <span className="row" style={{ gap: 6 }}><FiMoon aria-hidden="true" /> Protects your sleep</span>
        </div>
      </section>
      <section className="auth-form">
        <form className="auth-card" onSubmit={submit}>
          <div>
            <h2>{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
            <p className="muted" style={{ marginTop: 6 }}>{mode === "signin" ? "Sign in to see today's plan." : "Takes a minute. You'll set up your routine next."}</p>
          </div>
          {mode === "signup" && (
            <label className="field"><span>Name</span><input className="input" value={form.name} onChange={set("name")} required autoComplete="name" /></label>
          )}
          <label className="field"><span>Email</span><input className="input" type="email" value={form.email} onChange={set("email")} required autoComplete="email" /></label>
          <label className="field"><span>Password</span><input className="input" type="password" value={form.password} onChange={set("password")} required minLength={mode === "signup" ? 8 : undefined} autoComplete={mode === "signin" ? "current-password" : "new-password"} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? <span className="spinner" /> : mode === "signin" ? "Sign in" : "Create account"}</button>
          {USE_MOCKS && (
            <>
              <div className="divider">or</div>
              <button type="button" className="btn" onClick={demo} disabled={busy}>Explore with demo user Rahul</button>
            </>
          )}
          <p className="small muted" style={{ textAlign: "center" }}>
            {mode === "signin" ? "New here? " : "Already have an account? "}
            <button type="button" className="btn-ghost" style={{ border: 0, background: "none", color: "var(--primary)", fontWeight: 700, cursor: "pointer", padding: 0 }}
              onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}>
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
