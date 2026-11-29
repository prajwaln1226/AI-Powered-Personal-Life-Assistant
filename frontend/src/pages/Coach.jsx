import { FiShield, FiCheck } from "react-icons/fi";
import CoachChat from "../components/CoachChat.jsx";

export default function Coach() {
  return (
    <div className="dash">
      <section className="panel coach-page" aria-label="Chat with your coach">
        <CoachChat />
      </section>
      <aside className="dash-side">
        <section className="panel">
          <div className="panel-head"><h2>How every plan is checked</h2></div>
          <div className="pipeline">
            {[
              ["Input check", "Harmful or high-risk requests are caught first."],
              ["Plan drafted", "The AI proposes tasks from verified guidance."],
              ["Safety rules", "Sleep ≥ 7 h, study ≤ 10 h a day, rest days, no extreme diets."],
              ["You approve", "Nothing reaches your planner without your OK."],
            ].map(([t, d], i) => (
              <div key={t} className="pipe-step" style={{ alignItems: "flex-start" }}>
                <span className="avatar" style={{ width: 26, height: 26, fontSize: 12, background: i === 2 ? "var(--safe)" : "var(--primary)" }} aria-hidden="true">{i + 1}</span>
                <div><b>{t}</b><div className="small">{d}</div></div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Good to know</h2></div>
          <div className="pipeline small">
            <div className="pipe-step"><FiShield aria-hidden="true" color="var(--safe)" /> General guidance only, not medical advice.</div>
            <div className="pipe-step"><FiCheck aria-hidden="true" color="var(--safe)" /> Missed a task? Say so; the plan adapts instead of nagging.</div>
          </div>
        </section>
      </aside>
    </div>
  );
}
