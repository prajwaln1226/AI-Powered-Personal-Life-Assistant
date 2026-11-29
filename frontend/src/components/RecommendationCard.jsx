import { useState } from "react";
import { FiShield, FiShieldOff, FiCheck, FiX, FiCheckCircle } from "react-icons/fi";
import { api } from "../api/client.js";
import { useApp } from "../context/AppContext.jsx";
import { cat } from "../utils/categories.jsx";
import { fmtRange, fmtDate } from "../utils/time.js";

export const RULE_LABELS = {
  sleep_minimum: "Sleep below 7 hours",
  study_maximum: "More than 10 study hours a day",
  diet_extreme: "Extreme diet",
  fitness_extreme: "Unsafe training load",
  supplements: "Supplements or diet pills",
  medical_referral: "Medical question: see a doctor",
  wellbeing_escalation: "Wellbeing: reach out for support",
};

/**
 * Renders a Recommendation (section 8.1).
 * - blocked  -> safety shield card with the rule and an optional safer alternative
 * - passed   -> proposal with schedule items and Approve / Not now
 */
export default function RecommendationCard({ rec, onChange, onShowAlternative }) {
  const { toast, refresh } = useApp();
  const [busy, setBusy] = useState(false);

  if (rec.safety_status === "blocked") {
    return (
      <div className="shield blocked" role="alert">
        <div className="shield-head"><FiShieldOff aria-hidden="true" /> Blocked by the safety layer</div>
        <div className="pipeline" aria-label="Safety checks">
          <div className="pipe-step"><FiCheck color="var(--safe)" aria-hidden="true" /> Request understood</div>
          <div className="pipe-step"><FiX color="var(--danger)" aria-hidden="true" /> <span>Safety rule: <b>{RULE_LABELS[rec.rule_triggered] || rec.rule_triggered}</b></span></div>
        </div>
        {rec.alternative_recommendation_id && onShowAlternative && (
          <div><button className="btn btn-primary btn-sm" onClick={() => onShowAlternative(rec.alternative_recommendation_id)}>Show the safer plan</button></div>
        )}
      </div>
    );
  }

  const decide = async (approve) => {
    setBusy(true);
    try {
      const updated = approve ? await api.approveRecommendation(rec.id) : await api.rejectRecommendation(rec.id);
      onChange?.(updated);
      if (approve) {
        toast(updated.schedule.length ? "Added to your planner" : "Got it");
        refresh();
      }
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const days = [...new Set(rec.schedule.map((s) => s.start_time.slice(0, 10)))];

  return (
    <div className="shield passed">
      <div className="shield-head"><FiShield aria-hidden="true" /> Passed safety checks</div>
      {rec.milestones?.length > 0 && (
        <div className="small">
          <b>Milestones</b>
          <ol style={{ margin: "6px 0 0", paddingLeft: 20 }}>
            {rec.milestones.map((m) => <li key={m.id}>{m.title} <span className="muted">by {fmtDate(m.target_date, { day: "numeric", month: "short" })}</span></li>)}
          </ol>
        </div>
      )}
      {rec.schedule.length > 0 && (
        <div className="proposal-list">
          {days.length > 1 && <b className="small">Schedule ({rec.schedule.length} sessions)</b>}
          {rec.schedule.slice(0, 6).map((s) => (
            <div key={s.id} className="proposal-item" style={{ "--c": cat(s.category).color }}>
              <i aria-hidden="true" />
              <div>
                <div style={{ fontWeight: 650 }}>{s.title}</div>
                <div className="muted small">{fmtDate(s.start_time, { weekday: "short", day: "numeric", month: "short" })}, {fmtRange(s.start_time, s.end_time)}</div>
              </div>
            </div>
          ))}
          {rec.schedule.length > 6 && <div className="muted small">and {rec.schedule.length - 6} more</div>}
        </div>
      )}
      {rec.approval_status === "pending" ? (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => decide(true)}>
            {busy ? <span className="spinner" /> : <FiCheck aria-hidden="true" />} Approve
          </button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => decide(false)}>Not now</button>
        </div>
      ) : (
        <div className="small" style={{ color: rec.approval_status === "approved" ? "var(--safe)" : "var(--ink-3)", fontWeight: 700, display: "flex", gap: 6, alignItems: "center" }}>
          {rec.approval_status === "approved" ? <><FiCheckCircle aria-hidden="true" /> Approved and added to your planner</> : "Dismissed"}
        </div>
      )}
    </div>
  );
}
