import { useEffect, useState } from "react";
import { useApp } from "./context/AppContext.jsx";
import Shell from "./components/Shell.jsx";
import Toasts from "./components/Toasts.jsx";
import Login from "./pages/Login.jsx";
import Onboarding from "./pages/Onboarding.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Goals from "./pages/Goals.jsx";
import Planner from "./pages/Planner.jsx";
import Coach from "./pages/Coach.jsx";
import Progress from "./pages/Progress.jsx";
import Settings from "./pages/Settings.jsx";

const PAGES = {
  dashboard: Dashboard,
  goals: Goals,
  planner: Planner,
  coach: Coach,
  progress: Progress,
  account: Settings,
};

function useHashRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, "").split(/[?/]/)[0] || "dashboard";
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export default function App() {
  const { user, profile, booting } = useApp();
  const route = useHashRoute();

  let content;
  if (booting) {
    content = <div className="empty" style={{ paddingTop: "30vh" }}><span className="spinner" /></div>;
  } else if (!user) {
    content = <Login />;
  } else if (route === "onboarding" || (profile && !profile.availability?.length && !profile.preferences?.onboarded)) {
    content = <Onboarding />;
  } else {
    const Page = PAGES[route] || Dashboard;
    content = (
      <Shell route={PAGES[route] ? route : "dashboard"}>
        <Page />
      </Shell>
    );
  }

  return (
    <>
      {content}
      <Toasts />
    </>
  );
}
