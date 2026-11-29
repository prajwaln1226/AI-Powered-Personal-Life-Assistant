import { useEffect, useState } from "react";
import { FiPlus, FiZap, FiTrash2 } from "react-icons/fi";
import { api } from "../api/client.js";
import { useApp, useData } from "../context/AppContext.jsx";
import Modal from "../components/Modal.jsx";
import RecommendationCard from "../components/RecommendationCard.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { CATEGORIES, cat, CategoryTag } from "../utils/categories.jsx";
import { fmtDate } from "../utils/time.js";

const PRIORITY = { 1: "High priority", 2: "Medium priority", 3: "Low priority" };

function GoalCard({ goal, onPlan, onDelete }) {
  const { version } = useApp();
  const [milestones, setMilestones] = useState([]);
  useEffect(() => {
    let alive = true;
    api.getMilestones(goal.id).then((m) => alive && setMilestones(m)).catch(() => {});
    return () => { alive = false; };
  }, [goal.id, version]);

  const c = cat(goal.category);
  const done = milestones.filter((m) => m.status === "completed").length;
  const pct = milestones.length ? done / milestones.length : 0;

  return (
    <article className="panel goal" style={{ "--c": c.color }}>
      <div className="goal-icon" aria-hidden="true"><c.Icon /></div>
      <div style={{ minWidth: 0 }}>
        <h3>{goal.title}</h3>
        <div className="meta">
          <CategoryTag category={goal.category} />
          <span>{PRIORITY[goal.priority] || ""}</span>
          {goal.deadline && <span>Target {fmtDate(goal.deadline, { day: "numeric", month: "short", year: "numeric" })}</span>}
        </div>
        {milestones.length > 0 ? (
          <>
            <div className="row" style={{ marginTop: 14, gap: 10 }}>
              <div className="progress-bar" style={{ flex: 1, "--bar": c.color }}><i style={{ width: `${pct * 100}%` }} /></div>
              <span className="small muted num">{done}/{milestones.length} milestones</span>
            </div>
            <ol className="milestones">
              {milestones.map((m) => (
                <li key={m.id} className={m.status}>
                  <span className="m-dot" aria-hidden="true" />
                  <span>{m.title}{m.status === "in_progress" && <b style={{ color: c.color, fontSize: 12, marginLeft: 8 }}>In progress</b>}</span>
                  <span className="small muted">{fmtDate(m.target_date, { day: "numeric", month: "short" })}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="small muted" style={{ marginTop: 10 }}>No milestones yet. Let the assistant break this goal into steps and schedule it.</p>
        )}
      </div>
      <div className="row" style={{ gap: 6, alignSelf: "start" }}>
        <button className="btn btn-sm btn-primary" onClick={() => onPlan(goal)}><FiZap aria-hidden="true" /> {milestones.length ? "Plan this week" : "Break it down"}</button>
        <button className="icon-btn" onClick={() => onDelete(goal)} aria-label={`Delete ${goal.title}`}><FiTrash2 /></button>
      </div>
    </article>
  );
}

function NewGoalModal({ onClose, onCreated }) {
  const { toast } = useApp();
  const [form, setForm] = useState({ title: "", category: "education", deadline: "", priority: 2 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const goal = await api.createGoal({ ...form, deadline: form.deadline || null, priority: Number(form.priority) });
      toast("Goal added");
      onCreated(goal);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };
  return (
    <Modal title="Add a goal" subtitle="Be specific: “Learn Java and DSA by May” works better than “study more”." onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label className="field"><span>Goal</span><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required placeholder="e.g. Learn Python for data analysis" /></label>
        <div className="row-2">
          <label className="field"><span>Life area</span>
            <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="field"><span>Priority</span>
            <select className="select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value={1}>High</option><option value={2}>Medium</option><option value={3}>Low</option>
            </select>
          </label>
        </div>
        <label className="field"><span>Target date (optional)</span><input className="input" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-foot" style={{ marginTop: 6 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <span className="spinner" /> : "Add goal"}</button>
        </div>
      </form>
    </Modal>
  );
}

function PlanModal({ goal, onClose }) {
  const [state, setState] = useState({ loading: true, rec: null, alt: null, error: null });
  useEffect(() => {
    api.generatePlan(goal.id, 7)
      .then((rec) => setState({ loading: false, rec, alt: null, error: null }))
      .catch(async (err) => {
        if (err.body?.safety_status === "blocked") {
          const blocked = err.body;
          const alt = blocked.alternative_recommendation_id ? await api.getRecommendation(blocked.alternative_recommendation_id) : null;
          setState({ loading: false, rec: blocked, alt, error: null });
        } else setState({ loading: false, rec: null, alt: null, error: err.message });
      });
  }, [goal.id]);

  return (
    <Modal title={`Plan: ${goal.title}`} subtitle="The assistant proposes, the safety layer checks, you approve." onClose={onClose}>
      {state.loading && <div className="empty"><span className="spinner" /><p style={{ marginTop: 10 }}>Breaking your goal into steps and finding free time…</p></div>}
      {state.error && <p className="form-error">{state.error}</p>}
      {state.rec && (
        <div style={{ display: "grid", gap: 12 }}>
          <p>{state.rec.message}</p>
          <RecommendationCard rec={state.rec} onChange={(rec) => { setState((s) => ({ ...s, rec })); if (rec.approval_status !== "pending") setTimeout(onClose, 700); }} />
          {state.alt && <RecommendationCard rec={state.alt} onChange={(alt) => setState((s) => ({ ...s, alt }))} />}
        </div>
      )}
    </Modal>
  );
}

export default function Goals() {
  const { refresh, toast } = useApp();
  const goals = useData(() => api.getGoals());
  const [adding, setAdding] = useState(false);
  const [planning, setPlanning] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const remove = async () => {
    const goal = deleting;
    setDeleting(null);
    try { await api.deleteGoal(goal.id); toast("Goal deleted"); refresh(); } catch (err) { toast(err.message, "error"); }
  };

  const list = [...(goals.data || [])].sort((a, b) => a.priority - b.priority);

  return (
    <>
      <header className="page-head">
        <div><h1>Goals</h1><p>Big goals become milestones, and milestones become small daily tasks.</p></div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}><FiPlus aria-hidden="true" /> Add goal</button>
      </header>
      {goals.loading && !goals.data ? <div className="skeleton" /> : list.length ? (
        <div className="goal-list">
          {list.map((g) => <GoalCard key={g.id} goal={g} onPlan={setPlanning} onDelete={setDeleting} />)}
        </div>
      ) : (
        <div className="panel empty"><h3>No goals yet</h3><p>Add your first goal and the assistant will break it into steps.</p></div>
      )}
      {adding && <NewGoalModal onClose={() => setAdding(false)} onCreated={(g) => { setAdding(false); refresh(); setPlanning(g); }} />}
      {deleting && (
        <ConfirmDialog title="Delete this goal?" message={`"${deleting.title}" and its milestones will be removed. Tasks already in your planner stay.`}
          confirmLabel="Delete goal" onConfirm={remove} onCancel={() => setDeleting(null)} />
      )}
      {planning && <PlanModal goal={planning} onClose={() => { setPlanning(null); refresh(); }} />}
    </>
  );
}
