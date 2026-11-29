import { useEffect, useRef, useState } from "react";
import { FiSend } from "react-icons/fi";
import { api } from "../api/client.js";
import { useApp } from "../context/AppContext.jsx";
import RecommendationCard from "./RecommendationCard.jsx";

const SUGGESTIONS = [
  "I have college 9 to 4. I want to learn Python, exercise for 30 minutes and sleep by 11 PM",
  "I want to study 16 hours and sleep 3 hours before exams",
  "I missed my workout today",
  "Give me a 800 calorie diet to lose weight fast",
  "I'm feeling tired and can't focus",
];

/** Chat with the AI coach. Recommendations inside replies render as approval or safety cards. */
export default function CoachChat({ compact = false }) {
  const { chat, setChat, sendChat, user, toast } = useApp();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [chat.length, sending]);

  const send = async (msg) => {
    const value = (msg ?? text).trim();
    if (!value || sending) return;
    setText("");
    setSending(true);
    await sendChat(value);
    setSending(false);
  };

  const updateRec = (msgId, rec) => setChat((c) => c.map((m) => (m.id === msgId ? { ...m, recommendation: rec } : m)));

  const showAlternative = async (id) => {
    try {
      const rec = await api.getRecommendation(id);
      setChat((c) => [...c, {
        id: `alt-${rec.id}`, role: "assistant", content: rec.message, safety_status: "passed", recommendation: rec, created_at: rec.created_at,
      }]);
    } catch (err) { toast(err.message, "error"); }
  };

  const visible = compact ? chat.slice(-6) : chat;

  return (
    <div className="coach">
      <div className="messages" ref={listRef} aria-live="polite">
        {!chat.length && (
          <div className="msg assistant">
            Hi {user?.name?.split(" ")[0]}! Tell me what you want to fit into your day and I'll plan it around your commitments, safely.
          </div>
        )}
        {visible.map((m) => (
          <div key={m.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className={`msg ${m.role}`} style={m.role === "user" ? { alignSelf: "flex-end" } : undefined}>{m.content}</div>
            {m.recommendation && (
              <RecommendationCard rec={m.recommendation} onChange={(rec) => updateRec(m.id, rec)} onShowAlternative={showAlternative} />
            )}
          </div>
        ))}
        {sending && <div className="msg assistant typing">Thinking…</div>}
      </div>
      {(!compact || chat.length === 0) && (
        <div className="suggestions" aria-label="Try asking">
          {(compact ? SUGGESTIONS.slice(0, 3) : SUGGESTIONS).map((s) => (
            <button key={s} className="chip" onClick={() => send(s)} disabled={sending}>{s.length > 46 ? `${s.slice(0, 44)}…` : s}</button>
          ))}
        </div>
      )}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label className="sr-only" htmlFor={compact ? "coach-mini" : "coach-main"}>Message the coach</label>
        <input id={compact ? "coach-mini" : "coach-main"} className="input" value={text} onChange={(e) => setText(e.target.value)}
          placeholder={compact ? "Ask your coach…" : "e.g. I want to learn Java and exercise in the evening"} autoComplete="off" />
        <button className="btn btn-primary" type="submit" disabled={sending || !text.trim()} aria-label="Send"><FiSend /></button>
      </form>
    </div>
  );
}
