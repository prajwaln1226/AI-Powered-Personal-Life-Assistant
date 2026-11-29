/**
 * API client: the only place the frontend talks to the backend.
 *
 * VITE_USE_MOCKS=true  -> answered by ./mockServer.js (demo data, no backend needed)
 * VITE_USE_MOCKS=false -> real FastAPI backend at VITE_API_URL
 *
 * Every function returns the shared formats from PERSONAL_AI_ASSISTANT_MASTER.md section 8.1.
 * Errors are thrown as ApiClientError with the standard error body:
 *   {"error": {"code": "...", "message": "...", "details": null}}
 */
import { handle as mockHandle } from "./mockServer.js";

const env = (typeof import.meta !== "undefined" && import.meta.env) || {};
export const USE_MOCKS = String(env.VITE_USE_MOCKS ?? "true") !== "false";
const API_URL = (env.VITE_API_URL || "http://localhost:8000/api/v1").replace(/\/$/, "");
const TOKEN_KEY = "pla-token";

export class ApiClientError extends Error {
  constructor(status, body) {
    super(body?.error?.message || body?.message || "Something went wrong. Try again.");
    this.status = status;
    this.code = body?.error?.code || "unknown_error";
    this.body = body;
  }
}

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* ignore */ }
}

async function request(method, path, body) {
  const token = getToken();
  if (USE_MOCKS) {
    try {
      return await mockHandle(method, path, body, token);
    } catch (err) {
      throw new ApiClientError(err.status || 500, err.body || { error: { code: "mock_error", message: err.message } });
    }
  }
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiClientError(0, { error: { code: "network_error", message: "Can't reach the server. Check that the backend is running." } });
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiClientError(res.status, data);
  return data;
}

export const api = {
  // Auth -> {access_token, token_type, user}
  register: (payload) => request("POST", "/auth/register", payload),
  login: (email, password) => request("POST", "/auth/login", { email, password }),
  me: () => request("GET", "/me"),

  // Profile (Profile object) and consents
  getProfile: () => request("GET", "/profile"),
  updateProfile: (patch) => request("PUT", "/profile", patch),
  getConsents: () => request("GET", "/profile/consents"),
  updateConsents: (patch) => request("PUT", "/profile/consents", patch),

  // Goals -> Goal / [Goal], milestones -> [Milestone]
  getGoals: () => request("GET", "/goals"),
  createGoal: (goal) => request("POST", "/goals", goal),
  deleteGoal: (id) => request("DELETE", `/goals/${id}`),
  getMilestones: (goalId) => request("GET", `/goals/${goalId}/milestones`),

  // AI -> Recommendation / [Recommendation] / ChatMessage
  generatePlan: (goalId, horizonDays = 7) => request("POST", "/ai/generate-plan", { goal_id: goalId, horizon_days: horizonDays }),
  getRecommendation: (id) => request("GET", `/ai/recommendations/${id}`),
  approveRecommendation: (id) => request("POST", `/ai/recommendations/${id}/approve`),
  rejectRecommendation: (id) => request("POST", `/ai/recommendations/${id}/reject`),
  recommendForMissed: (scheduleId, status, reason) => request("POST", "/ai/recommend", { schedule_id: scheduleId, status, reason }),
  chat: (message) => request("POST", "/ai/chat", { message }),
  chatHistory: () => request("GET", "/ai/chat/history"),

  // Schedule -> [Schedule item]
  getToday: () => request("GET", "/schedule/today"),
  getWeek: (startDate) => request("GET", `/schedule/week${startDate ? `?start=${startDate}` : ""}`),

  // Check-ins -> Activity log
  completeTask: (taskId, scheduleId) => request("POST", `/tasks/${taskId}/complete`, { schedule_id: scheduleId }),
  taskFeedback: (taskId, scheduleId, status, reason = null) => request("POST", `/tasks/${taskId}/feedback`, { schedule_id: scheduleId, status, reason }),

  // Analytics -> Progress
  getProgress: (period = "week") => request("GET", `/analytics/progress?period=${period}`),

  // Notifications
  getNotificationPrefs: () => request("GET", "/notifications/prefs"),
  updateNotificationPrefs: (patch) => request("PUT", "/notifications/prefs", patch),

  // Privacy
  exportData: () => request("GET", "/account/export"),
  deleteAccount: () => request("DELETE", "/account"),
};
