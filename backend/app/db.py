# backend/app/db.py
from __future__ import annotations

from typing import Generator, Optional
import logging
import os

from sqlmodel import SQLModel, Session, create_engine
from .config import settings

log = logging.getLogger("cris.db")


def _build_db_url() -> str:
    # bevorzugt Settings; Fallback auf Umgebungsvariable; sonst SQLite
    return (
        getattr(settings, "db_url", None)
        or os.getenv("CRIS_DB_URL")
        or "sqlite:////app/data/cris.db"
    )


DB_URL = _build_db_url()

# SQLite braucht special connect args, Postgres nicht
connect_args = {"check_same_thread": False} if DB_URL.startswith("sqlite") else {}

# pre_ping gegen stale Verbindungen; echo=False (kannst Du bei Bedarf aktivieren)
engine = create_engine(DB_URL, connect_args=connect_args, pool_pre_ping=True, echo=False)


def init_db() -> None:
    """
    Tabellen anlegen (dev-freundlich). In Prod nutzt Du Alembic, aber das hier
    garantiert einen lauffähigen Start ohne Migrationen.
    """
    # Import registriert die Modelle im SQLModel-Metadatenkatalog
    try:
        from . import models  # noqa: F401
    except Exception as e:
        log.warning("Konnte Modelle nicht importieren: %s", e)

    try:
        SQLModel.metadata.create_all(engine)
        log.info("DB-Tabellen geprüft/angelegt (%s).", DB_URL)
    except Exception as e:
        log.exception("DB-Initialisierung fehlgeschlagen: %s", e)
        # nicht raisen: App startet, /health zeigt Status


def get_session() -> Generator[Session, None, None]:
    """FastAPI-Dependency: liefert eine DB-Session je Request."""
    with Session(engine) as session:
        yield session
