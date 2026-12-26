# AURA — Business Intelligence Consultant

AURA is a consultant-first workspace. Its signature capability, **Business-to-Technology Translation**, structures business challenges into requirements, data needs, analytical questions and proposed solutions.

## Run locally
Requirements: Docker + Docker Compose.

```bash
docker compose up --build
```
Frontend: http://localhost:5173  
API: http://localhost:8000/docs

## Important status
This is the first runnable foundation, not a production-certified application. It includes a responsive consultant workspace, a deterministic translation workflow, a CSV profiling endpoint, and initial tests. Authentication, persistence, tenant isolation, external LLM agents, XLSX ingestion and production hardening remain future implementation stages.

The consultant remains responsible for client discovery, validation, approvals and recommendations. AURA supports the consultant; it does not replace professional judgment.
