# Data contract — v0.1
The six JSON fixtures in shared/mock_data are fictional examples. user.json, availability.json, plan.json and feedback.json are objects; goals.json and tasks.json are arrays. Use snake_case JSON, string IDs (backend-generated UUIDs in real records; fixture IDs are illustrative), ISO dates YYYY-MM-DD, local HH:MM 24-hour times and IANA timezone. Store actual timestamps in UTC. Same-day windows only for MVP; split overnight windows across dates. End is exclusive; start must precede end. Priority integer 1–5 (5 highest), duration positive integer minutes.
## Fields
User: user_id, name, age (adult, optional), occupation (optional), timezone, preferences (wake_up_time, sleep_time, preferred_study_time, fitness_level; optional fields). Never share passwords or tokens with AI/ML.
Goal: goal_id, user_id, title, description, category, priority, deadline (nullable date), status (active/completed/archived).
Task: task_id, goal_id, title, category, duration_minutes, priority, status. AI proposals omit task_id, goal_id and status; backend assigns these.
Availability: date, timezone, available_windows [{start,end}], fixed_commitments [{title,start,end}]. Protected sleep, meals, breaks and travel must be excluded from available windows or included as fixed commitments.
Plan: plan_id, user_id, date, timezone, status (draft/approved), schedule [{task_id,title,category,start,end,status}], unscheduled [{task_id,reason}]. Each task appears at most once per plan; scheduled duration must match task duration. No overlapping entries or commitments. No silent omission.
Feedback: task_id, date, status, actual_duration_minutes (nonnegative integer or null), difficulty and energy_level (optional integers 1–5), feedback (optional text).
Categories: health, fitness, nutrition, education, career, sleep, personal.
Task statuses: pending, completed, partially_completed, skipped, rescheduled. Feedback accepts completed, partially_completed, skipped. Unknown values rejected. Required fields unless marked optional/nullable. Backend validates all boundaries; fixtures are examples, not executable schemas.
