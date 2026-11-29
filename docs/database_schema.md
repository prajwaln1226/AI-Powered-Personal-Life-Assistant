# PostgreSQL schema proposal — v0.1
UUID primary keys, UTC timestamptz created_at/updated_at where applicable. SQLAlchemy models and Alembic migrations owned by backend.
| Table | Key fields |
|---|---|
| users | user_id PK, email unique, password_hash, name |
| user_profiles | user_id PK/FK users, timezone, age nullable, occupation nullable, preferences JSONB |
| goals | goal_id PK, user_id FK users, title, description, category, priority, deadline nullable, status |
| tasks | task_id PK, goal_id FK goals, title, category, duration_minutes, priority, status |
| plans | plan_id PK, user_id FK users, date, timezone, status, availability JSONB, unscheduled JSONB |
| schedule_entries | entry_id PK, plan_id FK plans, task_id FK tasks, start_at, end_at, status; unique(plan_id,task_id) |
| activity_logs | log_id PK, task_id FK tasks, date, status, actual_duration_minutes nullable, difficulty nullable, energy_level nullable, feedback nullable; unique(task_id,date) |
| consents | consent_id PK, user_id FK users, purpose, granted, recorded_at |
Checks: priority 1–5, duration >0, end_at > start_at, valid enums. Partial unique index on plans(user_id,date) where status=approved. Validate schedule overlaps and ownership transactionally. User 1:N goals/plans; goal 1:N tasks; plan 1:N entries; task 1:N feedback across dates. No raw passwords. Implement users/profiles/goals/tasks first. Account deletion and retention policy required before real-user deployment.
