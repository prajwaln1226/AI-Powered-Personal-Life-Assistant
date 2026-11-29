# REST API contract — v0.1
Base http://localhost:8000/api/v1. JSON except where stated. All routes except health/register/login require Authorization: Bearer <token>. Derive user identity from token, never trust client user_id. All IDs are strings. See data_contract.md and fixtures.
| Method/path | Request | Success response |
|---|---|---|
| GET /health | none | 200 {"status":"healthy"} |
| POST /auth/register | {name,email,password} | 201 {user_id,name,email} |
| POST /auth/login | {email,password} | 200 {access_token,token_type:"bearer"} |
| GET /profile | none | 200 user.json |
| PATCH /profile | subset of editable profile fields | 200 user.json |
| POST /goals | title,description,category,priority,deadline | 201 goal object |
| GET /goals | none | 200 goals.json |
| POST /plans/generate | {goal_id,date,timezone,available_windows,fixed_commitments} | 201 plan.json (draft) |
| POST /plans/{id}/approve | none | 200 plan object (approved) |
| GET /plans/today | none | 200 approved plan or 404 |
| POST /tasks/{id}/feedback | feedback.json without task_id | 201 feedback object |
| POST /assistant/chat | {message} | 200 {reply} (safety checked) |
| GET /analytics | none | 200 {completed_tasks,total_tasks,completion_rate} (0–1; zero if no tasks) |
Errors: FastAPI standard {detail: string} for 400 invalid business rule, 401 unauthenticated, 404 missing/not owned, 409 conflict, 503 model unavailable. 422 validation uses FastAPI detail array. Unsafe plan requests: 400 with safe explanation; no draft. Do not expose stack traces. Approval revalidates plan and ownership; today uses profile timezone. Only one approved plan per user/date in MVP; conflicting approval returns 409. Chat and analytics are later milestones. OpenAPI at /docs once implemented.
