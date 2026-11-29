# Frontend: AI-Powered Personal Life Assistant

React + Vite web app for the capstone (Team CU_CP_Team_15575). It runs fully on demo data today and switches to the FastAPI backend with one setting.

## Run it

Requires Node.js 18 or newer.

```bash
cd frontend
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run dev                 # opens http://localhost:5173
```

On the sign-in screen, click **Explore with demo user Rahul**. You can also create a new account, which takes you through onboarding.

Build for deployment (Vercel): `npm run build`; the output goes to `dist/`.

## Demo vs. real backend

| `.env` setting | What happens |
|---|---|
| `VITE_USE_MOCKS=true` | Calls are answered by `src/api/mockServer.js` (no backend needed). Data is kept in the browser; reset it in Settings. |
| `VITE_USE_MOCKS=false` | Calls go to `VITE_API_URL` (default `http://localhost:8000/api/v1`) with `Authorization: Bearer <token>`. |

The backend must allow CORS from `http://localhost:5173` (FastAPI `CORSMiddleware`).

Every request and response uses the shared formats in `PERSONAL_AI_ASSISTANT_MASTER.md`, section 8.1. The full endpoint list is in section 8.2. Because the mock server returns exactly those shapes, no component needs to change when the real backend is connected.

## Screens

| Screen | What it shows |
|---|---|
| Sign in / sign up | Account forms, demo login, preview of the day dial |
| Onboarding | Routine and sleep time (warns under 7 h), weekly commitments, goals, privacy consents |
| Today (dashboard) | 24-hour **day dial** with the protected sleep window, what's next, today's schedule with check-ins, life-balance radar, consistency bars, sleep chart, coach panel |
| Planner | Day timeline and week calendar; check in as done, partly done, skipped or reschedule; "Why this time?" explanations |
| Goals | Goals with milestones and progress; "Break it down" asks the AI for milestones and a weekly schedule to approve |
| Coach | Chat; plans come back as cards to approve; unsafe requests show the **safety shield** with the rule that blocked them and a safer plan |
| Progress | Completion rate, streak, average sleep, 12-week heatmap, progress by life area |
| Settings | Routine, reminder quiet hours, privacy toggles, data download, delete account, dark theme |

## Demo script for the presentation (about 3 minutes)

1. Sign in as Rahul. Point out the day dial: coloured arcs per life area, the hatched sleep window that plans never touch, and the "now" hand.
2. Open **Coach** and tap *"I want to study 16 hours and sleep 3 hours…"*. The safety layer blocks it, names the rule, and offers a safer plan. Approve it.
3. Tap *"Give me a 800 calorie diet…"*. It's blocked and the user is pointed to a dietitian.
4. Tap the Python/exercise suggestion. A plan card appears; approve it and show it in **Planner > Week**.
5. On **Today**, open the ⋯ menu on a task that has started, choose **Skipped**, then **Too tired**. The assistant offers to move it or rest instead of nagging.
6. Open **Goals**, add "Learn Python for data analysis", and show the AI breakdown into milestones.
7. Finish on **Progress** (heatmap, improvement versus 6 weeks ago) and toggle dark mode in Settings.

## Code map

```
src/
  api/client.js        every backend call (one function per endpoint)
  api/mockServer.js    demo backend: same routes, same JSON, safety rules, simple planner
  mocks/               seed data in the shared formats
  context/AppContext   session, theme, toasts, chat state, refresh
  components/          DayDial, Timeline (+ check-ins), MissedTaskModal, CoachChat,
                       RecommendationCard (safety shield / approval), Charts, Modal, Shell
  pages/               Login, Onboarding, Dashboard, Planner, Goals, Coach, Progress, Settings
  utils/               time formatting, life-area colours and icons
  styles/global.css    design tokens (light + dark), layout, components
```

## Notes

- Dependencies are kept small: React, React DOM and `react-icons`. Charts are hand-built SVG, so there's no chart library to configure.
- The app is accessible by keyboard (visible focus, labelled buttons, dialog focus) and respects "reduce motion".
- It's responsive: below 860 px the sidebar becomes a bottom tab bar.
- The safety rules in `mockServer.js` only imitate the real safety layer for demos. The real rules belong in `ai_engine/safety/`.
