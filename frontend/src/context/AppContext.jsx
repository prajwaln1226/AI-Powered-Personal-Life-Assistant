import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, getToken, setToken } from "../api/client.js";

const AppContext = createContext(null);

function readTheme() {
  try {
    const saved = localStorage.getItem("pla-theme");
    if (saved) return saved;
  } catch { /* ignore */ }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [booting, setBooting] = useState(true);
  const [theme, setThemeState] = useState(readTheme);
  const [toasts, setToasts] = useState([]);
  const [chat, setChat] = useState([]);
  const [version, setVersion] = useState(0); // bump to make pages refetch

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("pla-theme", theme); } catch { /* ignore */ }
  }, [theme]);

  const toast = useCallback((message, kind = "info") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const loadSession = useCallback(async () => {
    if (!getToken()) { setBooting(false); return; }
    try {
      const [me, prof, history] = await Promise.all([api.me(), api.getProfile(), api.chatHistory()]);
      setUser(me);
      setProfile(prof);
      setChat(history);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => { loadSession(); }, [loadSession]);

  const signIn = useCallback(async (authResponse) => {
    setToken(authResponse.access_token);
    setUser(authResponse.user);
    const [prof, history] = await Promise.all([api.getProfile(), api.chatHistory()]);
    setProfile(prof);
    setChat(history);
  }, []);

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
    setProfile(null);
    setChat([]);
    window.location.hash = "#signin";
  }, []);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const sendChat = useCallback(async (text) => {
    const temp = { id: `tmp-${Date.now()}`, role: "user", content: text, safety_status: "passed", recommendation: null, created_at: new Date().toISOString() };
    setChat((c) => [...c, temp]);
    try {
      const reply = await api.chat(text);
      setChat((c) => [...c, reply]);
      return reply;
    } catch (err) {
      toast(err.message, "error");
      return null;
    }
  }, [toast]);

  const value = useMemo(() => ({
    user, setUser, profile, setProfile, booting, theme,
    setTheme: setThemeState, toggleTheme: () => setThemeState((t) => (t === "dark" ? "light" : "dark")),
    toasts, toast, signIn, signOut, chat, setChat, sendChat, version, refresh,
  }), [user, profile, booting, theme, toasts, toast, signIn, signOut, chat, sendChat, version, refresh]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  return useContext(AppContext);
}

/** Small data hook: runs `loader` and re-runs when `deps` or the app version change. */
export function useData(loader, deps = []) {
  const { version, toast } = useApp();
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    loader()
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((error) => {
        if (!alive) return;
        setState({ data: null, loading: false, error });
        toast(error.message, "error");
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps]);
  return state;
}
