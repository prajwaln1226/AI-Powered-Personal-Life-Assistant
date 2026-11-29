# Architecture — v0.1
React/Vite/Tailwind (localhost:5173) -> FastAPI (localhost:8000) -> PostgreSQL (localhost:5432). Python 3.11, SQLAlchemy, Alembic, Pydantic, JWT/Argon2. AI: Ollama/Qwen3 4B (localhost:11434), optional FAISS and sentence-transformers. ML: greedy baseline, OR-Tools, scikit-learn later.
## Flow
Backend authenticates, validates request, checks input safety, invokes AI task generation, validates proposals and assigns IDs, invokes scheduler, validates schedule and safety, stores draft, returns JSON. Approval is a separate authenticated operation. Feedback feeds analytics and later ML.
## Ownership
Frontend: frontend/. Backend: backend/app except AI/ML folders. AI: backend/app/services/ai_engine/ and knowledge_base/. ML: backend/app/services/ml_engine/ and datasets/synthetic/. Backend owns shared schemas and integration. Modules are imported Python functions, not separate services. Mock mode must work without Ollama; never silently bypass safety. Local demo is the deployment baseline.
