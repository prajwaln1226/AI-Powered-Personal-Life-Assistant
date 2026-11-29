import { FiHome, FiTarget, FiCalendar, FiMessageCircle, FiBarChart2, FiSettings, FiLogOut, FiMoon, FiSun } from "react-icons/fi";
import { useApp } from "../context/AppContext.jsx";
import { USE_MOCKS } from "../api/client.js";
import Logo from "./Logo.jsx";

const NAV = [
  { id: "dashboard", label: "Today", Icon: FiHome },
  { id: "planner", label: "Planner", Icon: FiCalendar },
  { id: "goals", label: "Goals", Icon: FiTarget },
  { id: "coach", label: "Coach", Icon: FiMessageCircle },
  { id: "progress", label: "Progress", Icon: FiBarChart2 },
  { id: "account", label: "Settings", Icon: FiSettings },
];

export default function Shell({ route, children }) {
  const { user, signOut, theme, toggleTheme } = useApp();
  return (
    <div className="app">
      <nav className="sidebar" aria-label="Main">
        <div className="brand">
          <Logo size={30} />
          <div>
            Life Assistant
            <small>Plan safely, stay consistent</small>
          </div>
        </div>
        {NAV.map(({ id, label, Icon }) => (
          <a key={id} href={`#${id}`} className="nav-item" aria-current={route === id ? "page" : undefined}>
            <Icon aria-hidden="true" /> {label}
          </a>
        ))}
        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar" aria-hidden="true">{user?.name?.[0]?.toUpperCase() || "?"}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700 }}>{user?.name}</div>
              <div className={`demo-badge ${USE_MOCKS ? "" : "live"}`}>{USE_MOCKS ? "Demo data" : "Connected to backend"}</div>
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
              {theme === "dark" ? <FiSun /> : <FiMoon />}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={signOut}><FiLogOut aria-hidden="true" /> Sign out</button>
          </div>
        </div>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
