import { useEffect, useState } from "react";
import { api, USE_MOCKS } from "../api/client.js";
import { resetDemoData } from "../api/mockServer.js";
import { useApp } from "../context/AppContext.jsx";
import { CATEGORIES, BALANCE_AREAS } from "../utils/categories.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";

export default function Settings() {
  const { user, profile, setProfile, theme, setTheme, toast, signOut, refresh } = useApp();
  const [routine, setRoutine] = useState({ wake_time: profile?.wake_time || "06:30", sleep_time: profile?.sleep_time || "22:30" });
  const [prefs, setPrefs] = useState(null);
  const [consents, setConsents] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    api.getNotificationPrefs().then(setPrefs).catch(() => {});
    api.getConsents().then(setConsents).catch(() => {});
  }, []);

  const saveRoutine = async () => {
    try {
      setProfile(await api.updateProfile(routine));
      toast("Routine saved");
      refresh();
    } catch (err) { toast(err.message, "error"); }
  };
  const updatePrefs = async (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try { await api.updateNotificationPrefs(patch); } catch (err) { toast(err.message, "error"); }
  };
  const updateConsent = async (key, value) => {
    setConsents((c) => ({ ...c, [key]: value }));
    try { await api.updateConsents({ [key]: value }); } catch (err) { toast(err.message, "error"); }
  };
  const exportData = async () => {
    try {
      const data = await api.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: "my-life-assistant-data.json" });
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) { toast(err.message, "error"); }
  };
  const deleteAccount = async () => {
    setConfirmDelete(false);
    try { await api.deleteAccount(); toast("Account deleted"); signOut(); } catch (err) { toast(err.message, "error"); }
  };

  const sleepH = (() => {
    const [sh, sm] = routine.sleep_time.split(":").map(Number);
    const [wh, wm] = routine.wake_time.split(":").map(Number);
    let m = wh * 60 + wm - (sh * 60 + sm);
    if (m <= 0) m += 1440;
    return m / 60;
  })();

  return (
    <>
      <header className="page-head"><div><h1>Settings</h1><p>Signed in as {user?.email}</p></div></header>
      <div className="settings">
        <section className="panel">
          <div className="panel-head"><h2>Routine</h2></div>
          <div className="row-2">
            <label className="field"><span>Wake up</span><input className="input" type="time" value={routine.wake_time} onChange={(e) => setRoutine({ ...routine, wake_time: e.target.value })} /></label>
            <label className="field"><span>Sleep by</span><input className="input" type="time" value={routine.sleep_time} onChange={(e) => setRoutine({ ...routine, sleep_time: e.target.value })} /></label>
          </div>
          <div className="row" style={{ justifyContent: "space-between", marginTop: 14 }}>
            <span className="small" style={{ color: sleepH >= 7 ? "var(--safe)" : "var(--danger)", fontWeight: 650 }}>
              {sleepH >= 7 ? `${sleepH.toFixed(1)} hours of sleep protected` : `Only ${sleepH.toFixed(1)} hours. Plans will still keep at least 7.`}
            </span>
            <button className="btn btn-primary btn-sm" onClick={saveRoutine}>Save routine</button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Reminders</h2></div>
          {prefs ? (
            <>
              <div className="row-2">
                <label className="field"><span>Quiet from</span><input className="input" type="time" value={prefs.quiet_start} onChange={(e) => updatePrefs({ quiet_start: e.target.value })} /></label>
                <label className="field"><span>Until</span><input className="input" type="time" value={prefs.quiet_end} onChange={(e) => updatePrefs({ quiet_end: e.target.value })} /></label>
              </div>
              <div className="field" style={{ marginTop: 14 }}><span>Remind me about</span>
                <div className="row" style={{ gap: 6 }}>
                  {BALANCE_AREAS.map((k) => {
                    const on = prefs.categories.includes(k);
                    return (
                      <button key={k} className="chip" aria-pressed={on}
                        onClick={() => updatePrefs({ categories: on ? prefs.categories.filter((c) => c !== k) : [...prefs.categories, k] })}>
                        {CATEGORIES[k].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : <span className="spinner" />}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Privacy</h2></div>
          {consents && [
            ["activity_learning", "Learn from my check-ins", "Suggest better times based on what you complete."],
            ["notifications", "Allow reminders", "Turn off to stop all reminders."],
            ["health_data", "Use health details I share", "Only used to keep suggestions safe for you."],
          ].map(([k, t, d]) => (
            <div key={k} className="setting">
              <div><b>{t}</b><p>{d}</p></div>
              <label className="toggle"><input type="checkbox" checked={!!consents[k]} onChange={(e) => updateConsent(k, e.target.checked)} aria-label={t} /><span /></label>
            </div>
          ))}
          <div className="setting">
            <div><b>Download my data</b><p>Everything stored about you, as a JSON file.</p></div>
            <button className="btn btn-sm" onClick={exportData}>Download</button>
          </div>
          <div className="setting">
            <div><b>Delete account</b><p>Removes your profile, goals, plans and history.</p></div>
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>Delete account</button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Appearance and data source</h2></div>
          <div className="setting">
            <div><b>Dark theme</b><p>Easier on the eyes at night.</p></div>
            <label className="toggle"><input type="checkbox" checked={theme === "dark"} onChange={(e) => setTheme(e.target.checked ? "dark" : "light")} aria-label="Dark theme" /><span /></label>
          </div>
          <div className="setting">
            <div>
              <b>{USE_MOCKS ? "Using demo data" : "Connected to the backend"}</b>
              <p>{USE_MOCKS ? "Set VITE_USE_MOCKS=false in frontend/.env to use the real API." : "Data comes from the FastAPI backend."}</p>
            </div>
            {USE_MOCKS && <button className="btn btn-sm" onClick={() => { resetDemoData(); toast("Demo data reset"); signOut(); }}>Reset demo data</button>}
          </div>
        </section>
      </div>
      {confirmDelete && (
        <ConfirmDialog title="Delete your account?" message="Your profile, goals, plans and history will be permanently deleted. This can't be undone."
          confirmLabel="Delete account" onConfirm={deleteAccount} onCancel={() => setConfirmDelete(false)} />
      )}
    </>
  );
}
