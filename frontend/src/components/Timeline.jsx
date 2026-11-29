import { useEffect, useRef, useState } from "react";
import { FiCheck, FiMoreHorizontal, FiInfo, FiSlash, FiRepeat, FiPieChart } from "react-icons/fi";
import { api } from "../api/client.js";
import { useApp } from "../context/AppContext.jsx";
import { cat, CategoryTag } from "../utils/categories.jsx";
import { fmtTime, fmtDuration, durationMin } from "../utils/time.js";
import MissedTaskModal from "./MissedTaskModal.jsx";

const STATUS_LABEL = { completed: "Done", partial: "Partly done", skipped: "Skipped" };

function CheckIn({ item, onMissed }) {
  const { toast, refresh } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const complete = async () => {
    setBusy(true);
    try {
      await api.completeTask(item.task_id, item.id);
      toast(`Nice work: "${item.title}" done`);
      refresh();
    } catch (err) { toast(err.message, "error"); } finally { setBusy(false); }
  };
  const partial = async () => {
    setOpen(false);
    try {
      await api.taskFeedback(item.task_id, item.id, "partial", null);
      toast("Logged as partly done. Every bit counts.");
      refresh();
    } catch (err) { toast(err.message, "error"); }
  };

  if (item.source === "user") return null; // fixed commitments need no check-in
  const started = new Date(item.start_time) <= new Date();

  return (
    <div className="checkin t-actions row" style={{ gap: 6 }} ref={ref}>
      {item.status === "pending" ? (
        <>
          {started && (
            <button className="btn btn-sm" onClick={complete} disabled={busy} aria-label={`Mark ${item.title} as done`}>
              {busy ? <span className="spinner" /> : <FiCheck aria-hidden="true" />} Done
            </button>
          )}
          <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`More options for ${item.title}`}>
            <FiMoreHorizontal />
          </button>
        </>
      ) : (
        <span className={`status-pill ${item.status}`}>{STATUS_LABEL[item.status] || item.status}</span>
      )}
      {open && (
        <div className="menu" role="menu">
          {started && <button role="menuitem" onClick={partial}><FiPieChart aria-hidden="true" /> Partly done</button>}
          {started && <button role="menuitem" onClick={() => { setOpen(false); onMissed(item, "skipped"); }}><FiSlash aria-hidden="true" /> Skipped</button>}
          <button role="menuitem" onClick={() => { setOpen(false); onMissed(item, "rescheduled"); }}><FiRepeat aria-hidden="true" /> Reschedule</button>
        </div>
      )}
    </div>
  );
}

export default function Timeline({ items, highlightId, emptyText = "Nothing planned. Ask the coach to plan your day." }) {
  const [why, setWhy] = useState(null);
  const [missed, setMissed] = useState(null);
  const now = new Date();

  if (!items?.length) return <div className="empty"><h3>Your day is open</h3><p>{emptyText}</p></div>;

  return (
    <div className="timeline">
      {items.map((s) => {
        const isNow = new Date(s.start_time) <= now && new Date(s.end_time) > now;
        const cls = ["t-item", s.status === "completed" ? "done" : "", s.status === "skipped" ? "skipped" : "", isNow || s.id === highlightId ? "now" : ""].join(" ");
        return (
          <div key={s.id}>
            <div className={cls} style={{ "--c": cat(s.category).color }} id={`item-${s.id}`}>
              <span className="t-time">{fmtTime(s.start_time)}</span>
              <span className="t-bar" aria-hidden="true" />
              <div style={{ minWidth: 0 }}>
                <div className="t-title">{s.title}</div>
                <div className="t-meta">
                  <CategoryTag category={s.category} />
                  <span>{fmtDuration(durationMin(s.start_time, s.end_time))}</span>
                  {isNow && <b style={{ color: "var(--primary)" }}>Happening now</b>}
                  {s.explanation && (
                    <button className="btn-ghost" style={{ border: 0, background: "none", padding: 0, color: "var(--ink-3)", cursor: "pointer", display: "inline-flex", gap: 4, alignItems: "center" }}
                      onClick={() => setWhy(why === s.id ? null : s.id)} aria-expanded={why === s.id}>
                      <FiInfo aria-hidden="true" /> Why this time?
                    </button>
                  )}
                </div>
              </div>
              <CheckIn item={s} onMissed={(item, mode) => setMissed({ item, mode })} />
            </div>
            {why === s.id && <div className="why">{s.explanation}</div>}
          </div>
        );
      })}
      {missed && <MissedTaskModal item={missed.item} mode={missed.mode} onClose={() => setMissed(null)} />}
    </div>
  );
}
