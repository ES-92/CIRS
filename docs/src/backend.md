# Backend (FastAPI)

Das Backend ist ein FastAPI-Service mit Alembic-Migrationen und JWT-Auth.

## Einstiegspunkte

- **`app/main.py`** – erstellt die FastAPI-App, hängt CORS, Router, Fehlerhandler an.
- **Router**: `app/routers/auth.py`, `app/routers/incidents.py`, `app/routers/audit.py`, `app/routers/stats.py`, `app/routers/config.py`

## Konfiguration (ENV)

| Variable | Beschreibung | Default |
|---|---|---|
| `CRIS_DB_URL` | SQLAlchemy URL mit psycopg2 | `postgresql+psycopg2://cirs:cirs@db:5432/cirs` |
| `CRIS_JWT_SECRET` | HMAC-Secret für JWT | `CHANGE_ME_DEV_SECRET` |
| `CRIS_SMTP_*` | (optional) E-Mail Versand | – |
| `CRIS_MAX_UPLOAD_MB` | Uploadlimit in MB | `10` |
| `CRIS_CLAMAV_ENABLED` | ClamAV prüfen? | `true` |
| `CRIS_CLAMAV_HOST` / `PORT` | ClamAV Daemon | `clamav:3310` |
| `CRIS_CLINIC_NAME` | Branding | `Klinikum Musterstadt` |
| `CRIS_CLINIC_LOGO_PATH` | Pfad zum Logo (PDF) | `/app/assets/logo.png` |
| `CRIS_CORS_ORIGINS` | Komma-liste erlaubter Origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `CRIS_ADMIN_EMAIL`/`CRIS_ADMIN_PASSWORD` | Dev-Bootstrap Admin | `admin@local` / `admin` |

## CORS

In `main.py` setzt die App `CORSMiddleware`.  
Achte darauf, dass **die exakten Origins** (mit Schema/Port) in `CRIS_CORS_ORIGINS` stehen.

## Laufzeit

```bash
# lokal (ohne Compose)
export CRIS_DB_URL=postgresql+psycopg2://...
uvicorn app.main:app --reload

# Migrationen
alembic revision -m "change xyz"
alembic upgrade head
```

## OpenAPI / Swagger

- Swagger UI: `/docs`
- ReDoc: `/redoc`
- OpenAPI JSON: `/openapi.json`

Die Endpunkte sind zusätzlich im Kapitel **API** kuratiert beschrieben.
