# Entwicklung & Betrieb

## Docker Compose

```bash
# Alles starten
docker compose up -d --build

# Logs
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f db
docker compose logs -f docs
```

## Alembic / DB

```bash
# in der Backend-Container-Shell
docker compose exec backend bash
alembic upgrade head
```

## Quality

- **Typehints / Lint** (optional einführen): `ruff`, `mypy`
- **Tests** (optional): `pytest` gegen FastAPI TestClient
- **Pre-commit**: Hooks für Black/Ruff

## Doku (dieses Portal)

```bash
# lokal im Container bereits aktiv (Port 8001)
mkdocs serve

# statisch bauen
mkdocs build
```

## Release-Hinweise

- Version in `app/main.py` anpassen (für `/` und `/health`).
- Changelog führen (z. B. `CHANGELOG.md`).
- Datenmigrationen via Alembic vor Deploy prüfen.
