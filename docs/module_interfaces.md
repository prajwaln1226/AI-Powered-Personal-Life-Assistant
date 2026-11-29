# Python module interfaces — v0.1
Synchronous functions initially; backend uses sync routes or worker threads for blocking inference. No direct database access from AI/ML. Pass only necessary profile fields, excluding identifiers and secrets where possible.
## AI (app/services/ai_engine/)
- safety.py: check_input_safety(user_input: str) -> dict
- goal_generator.py: generate_tasks(goal: dict, user_profile: dict) -> list[dict]
- safety.py: validate_recommendation(plan: dict, user_profile: dict) -> dict
- llm_service.py: generate_motivation(user_profile: dict, progress: dict) -> str (later)
Safety result: {"allowed": true, "reason": ""}; on rejection allowed=false and reason is a safe user-facing explanation. Exceptions/timeouts fail closed. Task proposals contain title, category, duration_minutes, priority. Backend assigns IDs, goal_id, pending status. Validate all proposals before scheduling.
## ML (app/services/ml_engine/scheduler.py)
- generate_schedule(tasks: list[dict], availability: dict, user_profile: dict) -> dict
- reschedule_tasks(tasks: list[dict], availability: dict, feedback: dict) -> dict (later)
Result: {schedule: [...], unscheduled: [...]} using plan.json entry formats. Backend adds plan metadata. Return unscheduled task IDs and reasons such as insufficient_time. Never overlap or shorten tasks silently. Validate positive durations and priority, subtract fixed commitments, protect rest. Deterministic tie-break by task_id for baseline.
## ML prediction (later)
predict_completion_probability(task: dict, user_context: dict) -> float in [0,1]. No prediction may override hard constraints. Use synthetic fixtures initially; report limitations.
## Integration
Backend checks ownership and safety before inference, validates AI proposals, calls scheduler, independently checks timing and calls final safety validator. Any failure prevents draft creation. Agree changes via PR before implementation.
