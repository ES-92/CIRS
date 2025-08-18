# CIRS – Critical Incident Reporting System

Willkommen zur Projektdokumentation.  
Das System besteht aus **FastAPI** (Backend), **Vite + React + MUI** (Frontend) und **PostgreSQL** (DB). Uploads werden per ClamAV geprüft, Auth läuft über JWT.

## Architektur

```mermaid
flowchart LR
  A[Frontend (Vite/React)] -- REST/JSON --> B[Backend (FastAPI)]
  B -- SQLAlchemy/SQLModel --> C[(PostgreSQL)]
  B -- ClamAV TCP 3310 --> D[ClamAV Daemon]
  B -- JWT --> E[Auth]
```

## Quickstart

```bash
# 1) .env (optional) – ansonsten greifen defaults aus docker-compose
# z.B. CRIS_JWT_SECRET=dev_secret

# 2) Start
docker compose up -d --build

# 3) Backend
http://localhost:8000/docs   # Swagger UI
http://localhost:8000/redoc  # ReDoc (optional)
http://localhost:8000/health

# 4) Frontend
http://localhost:5173

# 5) Docs (dieses Portal)
http://localhost:8001
```

!!! tip
    Der Admin wird beim Backend-Start aus `CRIS_ADMIN_EMAIL` / `CRIS_ADMIN_PASSWORD` erzeugt (nur dev).
