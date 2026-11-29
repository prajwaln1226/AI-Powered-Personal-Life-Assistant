import { useEffect, useRef, useState } from "react";
import { FiClock, FiArrowRightCircle, FiCoffee } from "react-icons/fi";
import Modal from "./Modal.jsx";
import { api } from "../api/client.js";
import { useApp } from "../context/AppContext.jsx";

const REASONS = [
  { id: "tired", label: "Too tired" },
  { id: "busy", label: "Something came up" },
  { id: "forgot", label: "Forgot" },
  { id: "other", label: "Other reason" },
];

/**
 * Missed-task flow: record why a task was skipped, then let the assistant
 * suggest a realistic adjustment instead of just saying "you missed it".
 */
export default function MissedTaskModal({ item, mode = "skipped", onClose }) {
  const { toast, refresh } = useApp();
  const [step, setStep] = useState(mode === "rescheduled" ? "loading" : "reason");
  const [options, setOptions] = useState([]);
  const [busyId, setBusyId] = useState(null);

  const loadOptions = async (status, reason) => {
    setStep("loading");
    try {
      await api.taskFeedback(item.task_id, item.id, status, reason);
      const recs = await api.recommendForMissed(item.id, status, reason);
      setOptions(status === "rescheduled" ? recs.filter((r) => r.schedule.length) : recs);
      setStep("options");
      refresh();
    } catch (err) {
      toast(err.message, "error");
      onClose();
    }
  };

  // Reschedule skips the reason step (ref guard: StrictMode runs effects twice in development).
  const started = useRef(false);
  useEffect(() => {
    if (mode === "rescheduled" && !started.current) {
      started.current = true;
      loadOptions("rescheduled", null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = async (rec) => {
    setBusyId(rec.id);
    try {
      await api.approveRecommendation(rec.id);
      toast(rec.schedule.length ? "Plan updated" : "Okay, no changes to your plan");
      refresh();
      onClose();
    } catch (err) {
      toast(err.message, "error");
      setBusyId(null);
    }
  };

  const icon = (rec) => (rec.schedule.length === 0 ? <FiCoffee /> : rec.message.toLowerCase().includes("tomorrow") ? <FiArrowRightCircle /> : <FiClock />);

  return (
    <Modal
      title={step === "reason" ? `What got in the way of "${item.title}"?` : "Let's adjust, not restart"}
      subtitle={step === "reason" ? "This helps the planner learn better times for you." : "Pick what works for you. Nothing changes until you choose."}
      onClose={onClose}
    >
      {step === "reason" && (
        <div className="choice-grid">
          {REASONS.map((r) => (
            <button key={r.id} className="choice" onClick={() => loadOptions("skipped", r.id)}>{r.label}</button>
          ))}
        </div>
      )}
      {step === "loading" && <div className="empty"><span className="spinner" /><p style={{ marginTop: 10 }}>Finding a realistic adjustment…</p></div>}
      {step === "options" && (
        <div style={{ display: "grid", gap: 10 }}>
          {options.map((rec) => (
            <button key={rec.id} className="choice" style={{ justifyContent: "flex-start", fontWeight: 600 }} disabled={busyId !== null}
              onClick={() => choose(rec)}>
              <span style={{ color: "var(--primary)", fontSize: 20, display: "grid" }}>{busyId === rec.id ? <span className="spinner" /> : icon(rec)}</span>
              <span>{rec.message}</span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
